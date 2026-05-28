from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from database.session import get_db
from entities.schemas import UserCreate, UserLogin, UserResponse, Token
from services.auth_service import AuthService
from utils.security import create_access_token, decode_access_token
from repositories.user_repository import UserRepository
from exceptions.exceptions import UnauthorizedError
from models.models import User

router = APIRouter(prefix="/auth", tags=["Authentication"])

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

async def get_current_user(
    request: Request,
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db)
) -> User:
    actual_token = token
    if not actual_token:
        actual_token = request.query_params.get("token")
        
    if not actual_token:
        raise UnauthorizedError("Invalid or expired session token")

    payload = decode_access_token(actual_token)
    user_id_str = payload.get("sub")
    if not user_id_str:
        raise UnauthorizedError("Invalid or expired session token")
    
    try:
        user_id = int(user_id_str)
    except ValueError:
        raise UnauthorizedError("Invalid token payload")
        
    user = await UserRepository.get_by_id(db, user_id)
    if not user:
        raise UnauthorizedError("User associated with this token does not exist")
    return user



@router.post("/register", response_model=UserResponse, status_code=201)
async def register(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    return await AuthService.register_user(db, user_in)

@router.post("/login", response_model=Token)
async def login(credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    user = await AuthService.authenticate_user(db, credentials)
    access_token = create_access_token(subject=user.id)
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.from_orm(user)
    )
