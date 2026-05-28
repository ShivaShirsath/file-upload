from sqlalchemy.ext.asyncio import AsyncSession
from models.models import User
from entities.schemas import UserCreate, UserLogin
from repositories.user_repository import UserRepository
from utils.security import get_password_hash, verify_password
from exceptions.exceptions import UserAlreadyExistsError, InvalidCredentialsError

class AuthService:
    @staticmethod
    async def register_user(db: AsyncSession, user_in: UserCreate) -> User:
        # Check if user already exists
        existing = await UserRepository.get_by_email(db, user_in.email)
        if existing:
            raise UserAlreadyExistsError()
        
        # Hash password and save
        hashed_password = get_password_hash(user_in.password)
        new_user = User(email=user_in.email, hashed_password=hashed_password)
        await UserRepository.create(db, new_user)
        await db.commit()
        await db.refresh(new_user)
        return new_user

    @staticmethod
    async def authenticate_user(db: AsyncSession, credentials: UserLogin) -> User:
        user = await UserRepository.get_by_email(db, credentials.email)
        if not user:
            raise InvalidCredentialsError()
        
        if not verify_password(credentials.password, user.hashed_password):
            raise InvalidCredentialsError()
            
        return user
