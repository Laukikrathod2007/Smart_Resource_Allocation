import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

import models
from database import get_db
from security import decode_access_token

bearer = HTTPBearer(auto_error=False)


def _user_from_token(token: str, db: Session) -> models.User | None:
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub"))
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None
    user = db.query(models.User).filter(models.User.id == user_id, models.User.is_active.is_(True)).first()
    if user and payload.get("role") not in (None, user.role.value):
        # Role changed since the token was issued; force a fresh login.
        return None
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> models.User:
    if credentials is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    user = _user_from_token(credentials.credentials, db)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> models.User | None:
    if credentials is None:
        return None
    return _user_from_token(credentials.credentials, db)


def require_roles(*roles: models.UserRole):
    def checker(current_user: models.User = Depends(get_current_user)) -> models.User:
        if current_user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current_user

    return checker


ANY_ROLE = require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR, models.UserRole.VIEWER)
OPERATORS = require_roles(models.UserRole.ADMIN, models.UserRole.OPERATOR)
ADMINS = require_roles(models.UserRole.ADMIN)
