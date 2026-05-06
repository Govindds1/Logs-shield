from pathlib import Path

from dotenv import load_dotenv

# Load backend/.env before reading AWS_* and other config from the environment.
load_dotenv(Path(__file__).resolve().parent / ".env")

import logging
import os
import re
import time
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any

import jwt
from botocore.exceptions import ClientError
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field

from parser import analyze_logs

logger = logging.getLogger(__name__)

# Lazy-loaded so `uvicorn main:app` works before `pip install -r requirements.txt`
# (log analysis routes do not need passlib; auth routes do).
_pwd_context: Any = None
security_bearer = HTTPBearer(auto_error=False)


def _get_pwd_context():
    global _pwd_context
    if _pwd_context is not None:
        return _pwd_context
    try:
        from passlib.context import CryptContext
    except ImportError as exc:
        logger.error(
            "passlib is not installed; auth is unavailable. Run: pip install 'passlib[bcrypt]' bcrypt"
        )
        raise HTTPException(
            status_code=503,
            detail=(
                "Auth dependencies missing on the server. From the backend folder run: "
                "pip install -r requirements.txt"
            ),
        ) from exc
    _pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
    return _pwd_context

JWT_SECRET = os.getenv("LOGSHIELD_JWT_SECRET", "dev-only-change-me")
JWT_ALG = "HS256"
JWT_EXPIRE_DAYS = int(os.getenv("LOGSHIELD_JWT_EXPIRE_DAYS", "7"))
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# --- DynamoDB users (login / signup) ---
# Table default: LogShield_Users (override LOGSHIELD_USERS_TABLE).
# Partition key: String attribute holding the login email (default attribute name "email";
# if your table uses another name, e.g. "username", set LOGSHIELD_USERS_PK_ATTR=username).
# Other attributes written by this API: user_id (String), password_hash (String), created_at (Number).
USERS_TABLE_NAME = os.getenv("LOGSHIELD_USERS_TABLE", "LogShield_Users")
USERS_PK_ATTR = (os.getenv("LOGSHIELD_USERS_PK_ATTR", "email") or "email").strip()
AWS_REGION = os.getenv("AWS_REGION", "ap-south-1")

_users_table: Any | None = None
_users_init_failed: bool = False


class SignUpIn(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)


class SignInIn(BaseModel):
    email: str
    password: str


def _normalize_email(value: str) -> str:
    return value.strip().lower()


def _validate_email(email: str) -> None:
    if not EMAIL_RE.match(email):
        raise HTTPException(status_code=400, detail="Invalid email address.")


def _get_users_table():
    global _users_table, _users_init_failed
    if _users_init_failed:
        return None
    if _users_table is not None:
        return _users_table
    # Users table is independent of LOGSHIELD_DISABLE_DYNAMODB (that flag is for scan history only).
    if os.getenv("LOGSHIELD_DISABLE_USERS_TABLE", "").lower() in ("1", "true", "yes"):
        _users_init_failed = True
        return None

    try:
        import boto3
    except ImportError:
        logger.warning("boto3 not installed; user accounts disabled")
        _users_init_failed = True
        return None

    try:
        kwargs: dict[str, str] = {"region_name": AWS_REGION}
        key_id = os.getenv("AWS_ACCESS_KEY_ID")
        secret = os.getenv("AWS_SECRET_ACCESS_KEY")
        if key_id and secret:
            kwargs["aws_access_key_id"] = key_id
            kwargs["aws_secret_access_key"] = secret

        dynamodb = boto3.resource("dynamodb", **kwargs)
        table = dynamodb.Table(USERS_TABLE_NAME)
        try:
            table.load()
        except ClientError as exc:
            err = exc.response.get("Error", {}) or {}
            code = err.get("Code", "")
            if code == "ResourceNotFoundException":
                logger.warning(
                    "DynamoDB users table not found: %r in region %r",
                    USERS_TABLE_NAME,
                    AWS_REGION,
                )
                _users_init_failed = True
                _users_table = None
                return None
        _users_table = table
        logger.info(
            "DynamoDB users table ready: name=%r region=%r partition_key_attr=%r",
            USERS_TABLE_NAME,
            AWS_REGION,
            USERS_PK_ATTR,
        )
        return _users_table
    except Exception as exc:
        logger.warning("Users DynamoDB init failed: %s", exc)
        _users_init_failed = True
        _users_table = None
        return None


def _hash_password(raw: str) -> str:
    return _get_pwd_context().hash(raw)


def _verify_password(raw: str, hashed: str) -> bool:
    return _get_pwd_context().verify(raw, hashed)


def _create_access_token(user_id: str, email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS)
    payload = {"sub": user_id, "email": _normalize_email(email), "exp": expire}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def _decode_token(token: str) -> str:
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
        sub = payload.get("sub")
        if not isinstance(sub, str) or not sub.strip():
            raise jwt.InvalidTokenError("missing sub")
        return sub.strip()
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session.") from exc


def _optional_user_id(credentials: HTTPAuthorizationCredentials | None) -> str | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    token = (credentials.credentials or "").strip()
    if not token:
        return None
    try:
        return _decode_token(token)
    except HTTPException:
        return None


def _require_user_id(credentials: HTTPAuthorizationCredentials | None) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Not authenticated.")
    token = (credentials.credentials or "").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return _decode_token(token)


app = FastAPI(
    title="LogGuard API",
    description="Analyze access logs (text, JSON, CSV) for threat patterns.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- DynamoDB (LogShield history) ---
# Credentials / region: backend/.env (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION)
# or ~/.aws/credentials / IAM role. Optional: LOGSHIELD_HISTORY_TABLE (default LogShield_History).
# Set LOGSHIELD_DISABLE_DYNAMODB=1 to skip writes (e.g. local dev without AWS).
# History: supports user_id+report_id (Query) or legacy report_id-only PK (Scan filtered by user_id).
DYNAMODB_TABLE_NAME = os.getenv("LOGSHIELD_HISTORY_TABLE", "LogShield_History")

_dynamodb_table: Any | None = None
_dynamodb_init_failed: bool = False
# Cached from DescribeTable so we support both composite (user_id + report_id) and legacy (report_id only).
_history_hash_key: str | None = None
_history_range_key: str | None = None
_history_schema_loaded: bool = False


def _reset_history_schema_cache() -> None:
    global _history_hash_key, _history_range_key, _history_schema_loaded
    _history_hash_key = None
    _history_range_key = None
    _history_schema_loaded = False


def _coerce_int(value: Any) -> int:
    if value is None:
        return 0
    if isinstance(value, Decimal):
        return int(value)
    return int(value)


def _load_history_key_schema(table: Any) -> tuple[str | None, str | None]:
    """Return (HASH attr, RANGE attr) for the history table; (None, None) if describe fails."""
    global _history_hash_key, _history_range_key, _history_schema_loaded
    if _history_schema_loaded:
        return _history_hash_key, _history_range_key
    try:
        client = table.meta.client
        resp = client.describe_table(TableName=table.name)
        hk = rk = None
        for el in resp.get("Table", {}).get("KeySchema", []):
            if el.get("KeyType") == "HASH":
                hk = el.get("AttributeName")
            elif el.get("KeyType") == "RANGE":
                rk = el.get("AttributeName")
        _history_hash_key = hk
        _history_range_key = rk
        _history_schema_loaded = True
        logger.info(
            "History DynamoDB key schema for %r: HASH=%r RANGE=%r",
            table.name,
            hk,
            rk,
        )
    except ClientError as exc:
        logger.warning("Could not describe history table keys: %s", exc)
        _history_hash_key = None
        _history_range_key = None
        _history_schema_loaded = True
    return _history_hash_key, _history_range_key


def _history_item_dict(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "report_id": str(row.get("report_id", "")),
        "filename": str(row.get("filename", "")),
        "threat_count": _coerce_int(row.get("threat_count")),
        "total_lines": _coerce_int(row.get("total_lines")),
        "timestamp": _coerce_int(row.get("timestamp")),
    }


def _history_query_by_user_id(table: Any, user_id: str, cap: int) -> list[dict[str, Any]]:
    from boto3.dynamodb.conditions import Key

    items: list[dict[str, Any]] = []
    query_kwargs: dict[str, Any] = {
        "KeyConditionExpression": Key("user_id").eq(user_id),
        "ScanIndexForward": False,
        "Limit": cap,
    }
    while len(items) < cap:
        resp = table.query(**query_kwargs)
        for row in resp.get("Items", []):
            items.append(_history_item_dict(row))
            if len(items) >= cap:
                break
        key = resp.get("LastEvaluatedKey")
        if not key or len(items) >= cap:
            break
        query_kwargs = {
            "KeyConditionExpression": Key("user_id").eq(user_id),
            "ScanIndexForward": False,
            "Limit": cap - len(items),
            "ExclusiveStartKey": key,
        }
    items.sort(key=lambda r: r["timestamp"], reverse=True)
    return items[:cap]


def _history_scan_by_user_id(table: Any, user_id: str, cap: int) -> list[dict[str, Any]]:
    from boto3.dynamodb.conditions import Attr

    items: list[dict[str, Any]] = []
    scan_kwargs: dict[str, Any] = {"FilterExpression": Attr("user_id").eq(user_id)}
    while len(items) < cap:
        resp = table.scan(**scan_kwargs)
        for row in resp.get("Items", []):
            if str(row.get("user_id", "")) != user_id:
                continue
            items.append(_history_item_dict(row))
            if len(items) >= cap:
                break
        lek = resp.get("LastEvaluatedKey")
        if not lek:
            break
        scan_kwargs = {"FilterExpression": Attr("user_id").eq(user_id), "ExclusiveStartKey": lek}
    items.sort(key=lambda r: r["timestamp"], reverse=True)
    return items[:cap]


def _get_history_table():
    """Lazy DynamoDB table handle; returns None if disabled or unavailable."""
    global _dynamodb_table, _dynamodb_init_failed
    if _dynamodb_init_failed:
        return None
    if _dynamodb_table is not None:
        return _dynamodb_table
    if os.getenv("LOGSHIELD_DISABLE_DYNAMODB", "").lower() in ("1", "true", "yes"):
        _dynamodb_init_failed = True
        return None

    try:
        import boto3
    except ImportError:
        logger.warning("boto3 not installed; DynamoDB history disabled (pip install boto3)")
        _dynamodb_init_failed = True
        return None

    try:
        kwargs: dict[str, str] = {"region_name": AWS_REGION}
        key_id = os.getenv("AWS_ACCESS_KEY_ID")
        secret = os.getenv("AWS_SECRET_ACCESS_KEY")
        if key_id and secret:
            kwargs["aws_access_key_id"] = key_id
            kwargs["aws_secret_access_key"] = secret

        dynamodb = boto3.resource("dynamodb", **kwargs)
        table = dynamodb.Table(DYNAMODB_TABLE_NAME)
        try:
            table.load()
        except ClientError as exc:
            err = exc.response.get("Error", {}) or {}
            code = err.get("Code", "")
            if code == "ResourceNotFoundException":
                logger.warning(
                    "DynamoDB table not found: %r in region %r",
                    DYNAMODB_TABLE_NAME,
                    AWS_REGION,
                )
                _dynamodb_init_failed = True
                _dynamodb_table = None
                _reset_history_schema_cache()
                return None
            if code in ("AccessDeniedException", "AccessDenied"):
                logger.warning(
                    "DescribeTable denied for %r; will still try PutItem/Scan if IAM allows.",
                    DYNAMODB_TABLE_NAME,
                )
            else:
                logger.warning(
                    "DescribeTable failed (%s): %s — continuing without verify.",
                    code,
                    err.get("Message", ""),
                )
        _dynamodb_table = table
        return _dynamodb_table
    except Exception as exc:
        logger.warning(
            "DynamoDB init failed; history disabled. Table=%r region=%r — %s",
            DYNAMODB_TABLE_NAME,
            AWS_REGION,
            exc,
        )
        _dynamodb_init_failed = True
        _dynamodb_table = None
        _reset_history_schema_cache()
        return None


def save_to_history(user_id: str, filename: str, threat_count: int, total_lines: int) -> None:
    """Persist one scan for a signed-in user; item keys follow the table's DescribeTable schema."""
    table = _get_history_table()
    if table is None:
        return
    report_id = str(uuid.uuid4())
    ts = Decimal(str(int(time.time())))
    common: dict[str, Any] = {
        "filename": filename or "(unnamed)",
        "threat_count": Decimal(str(int(threat_count))),
        "total_lines": Decimal(str(int(total_lines))),
        "timestamp": ts,
    }
    hk, rk = _load_history_key_schema(table)
    item: dict[str, Any] = {**common, "user_id": user_id}

    if hk == "user_id" and rk == "report_id":
        item["user_id"] = user_id
        item["report_id"] = report_id
    elif hk == "user_id" and rk is None:
        logger.error(
            "History table partition key is only user_id with no sort key; "
            "DynamoDB cannot store more than one scan per user. Add a sort key (e.g. report_id String)."
        )
        return
    elif hk == "report_id" and rk == "user_id":
        item["report_id"] = report_id
        item["user_id"] = user_id
    elif hk == "report_id" and rk is None:
        item["report_id"] = report_id
    elif hk == "report_id" and rk:
        item["report_id"] = report_id
        if rk not in item:
            item[rk] = ts
    else:
        item["report_id"] = report_id

    try:
        table.put_item(Item=item)
        logger.info(
            "Saved report history: user=%s file=%r threats=%s lines=%s keys=%r",
            user_id,
            filename,
            threat_count,
            total_lines,
            {k: item.get(k) for k in ([hk, rk] if hk else []) if k},
        )
    except ClientError as exc:
        logger.error("DynamoDB PutItem failed (check table key schema and IAM): %s", exc)
    except Exception as exc:
        logger.error("Failed to save report to DynamoDB: %s", exc, exc_info=True)


@app.post("/auth/signup")
def auth_signup(body: SignUpIn) -> dict[str, Any]:
    table = _get_users_table()
    if table is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "Accounts are unavailable. Create a DynamoDB table "
                f"{USERS_TABLE_NAME!r} with a String partition key (default attribute name "
                f"'email'; override with LOGSHIELD_USERS_PK_ATTR), plus attributes user_id, "
                "password_hash. Check AWS_REGION and credentials, or set LOGSHIELD_DISABLE_USERS_TABLE=1 "
                "to skip auth DB."
            ),
        )
    email = _normalize_email(body.email)
    _validate_email(email)
    user_id = str(uuid.uuid4())
    try:
        item: dict[str, Any] = {
            USERS_PK_ATTR: email,
            "user_id": user_id,
            "password_hash": _hash_password(body.password),
            "created_at": Decimal(str(int(time.time()))),
        }
        table.put_item(
            Item=item,
            ConditionExpression="attribute_not_exists(#pk)",
            ExpressionAttributeNames={"#pk": USERS_PK_ATTR},
        )
    except ClientError as exc:
        err = exc.response.get("Error", {}) or {}
        if err.get("Code") == "ConditionalCheckFailedException":
            raise HTTPException(status_code=409, detail="An account with this email already exists.") from exc
        logger.exception("Signup PutItem failed: %s", exc)
        raise HTTPException(status_code=502, detail="Could not create account.") from exc

    token = _create_access_token(user_id, email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"user_id": user_id, "email": email},
    }


@app.post("/auth/signin")
def auth_signin(body: SignInIn) -> dict[str, Any]:
    table = _get_users_table()
    if table is None:
        raise HTTPException(status_code=503, detail="Accounts are unavailable (DynamoDB users table).")
    email = _normalize_email(body.email)
    _validate_email(email)
    try:
        resp = table.get_item(Key={USERS_PK_ATTR: email})
    except ClientError as exc:
        logger.exception("Signin GetItem failed: %s", exc)
        raise HTTPException(status_code=502, detail="Could not sign in.") from exc

    item = resp.get("Item") or {}
    hashed = item.get("password_hash")
    user_id = item.get("user_id")
    if not isinstance(hashed, str) or not isinstance(user_id, str):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not _verify_password(body.password, hashed):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = _create_access_token(user_id, email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"user_id": user_id, "email": email},
    }


@app.get("/auth/me")
def auth_me(credentials: HTTPAuthorizationCredentials | None = Depends(security_bearer)) -> dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Not authenticated.")
    token = (credentials.credentials or "").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail="Invalid or expired session.") from exc
    sub = payload.get("sub")
    mail = payload.get("email", "")
    if not isinstance(sub, str) or not sub.strip():
        raise HTTPException(status_code=401, detail="Invalid session.")
    return {
        "user": {
            "user_id": sub.strip(),
            "email": mail if isinstance(mail, str) else "",
        }
    }


@app.get("/history")
def get_history(
    limit: int = 100,
    credentials: HTTPAuthorizationCredentials | None = Depends(security_bearer),
) -> dict[str, Any]:
    """Return recent scan records for the signed-in user only (newest first)."""
    user_id = _require_user_id(credentials)
    cap = max(1, min(limit, 500))
    table = _get_history_table()
    if table is None:
        return {
            "dynamodb_enabled": False,
            "items": [],
            "message": (
                "DynamoDB is disabled or unavailable. "
                "Unset LOGSHIELD_DISABLE_DYNAMODB, set AWS credentials and LOGSHIELD_HISTORY_TABLE. "
                "See server logs for the init error."
            ),
        }
    try:
        hk, rk = _load_history_key_schema(table)
        if hk == "user_id" and rk in (None, "report_id"):
            items = _history_query_by_user_id(table, user_id, cap)
        elif hk is None:
            items = _history_scan_by_user_id(table, user_id, cap)
        else:
            items = _history_scan_by_user_id(table, user_id, cap)

        return {"dynamodb_enabled": True, "items": items}
    except ClientError as exc:
        err = exc.response.get("Error", {}) or {}
        logger.exception("DynamoDB history read failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail=f"DynamoDB error: {err.get('Message', exc)}",
        ) from exc
    except Exception as exc:
        logger.exception("History read failed: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "LogGuard API",
        "health": "/health",
        "analyze": "POST /analyze",
        "history": "GET /history (Authorization: Bearer)",
        "auth_signup": "POST /auth/signup",
        "auth_signin": "POST /auth/signin",
        "auth_me": "GET /auth/me",
        "docs": "/docs",
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/analyze")
async def analyze(
    file: UploadFile = File(...),
    credentials: HTTPAuthorizationCredentials | None = Depends(security_bearer),
) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded.")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty file.")

    text = raw.decode("utf-8", errors="replace")
    result = analyze_logs(text)

    summary = result.get("summary") or {}
    user_id = _optional_user_id(credentials)
    if user_id:
        save_to_history(
            user_id,
            file.filename,
            threat_count=int(summary.get("total_threats", 0)),
            total_lines=int(summary.get("total_lines", 0)),
        )

    return result
