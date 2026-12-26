"""Model: the one MySQL table. Full Aadhaar and PAN numbers are never stored."""

import uuid
from datetime import datetime

from sqlalchemy import URL, LargeBinary, String, create_engine, func, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from .config import settings

MAX_PHOTO_BYTES = 5 * 1024 * 1024

server_url = URL.create(
    "mysql+pymysql",
    username=settings.mysql_user,
    password=settings.mysql_password,
    host=settings.mysql_host,
    port=settings.mysql_port,
    query={"charset": "utf8mb4"},
)
engine = create_engine(server_url.set(database=settings.mysql_database), pool_pre_ping=True)
Session = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class Customer(Base):
    """What has been verified in one chat. The agent reads this to know what is left."""

    __tablename__ = "customers"

    chat_id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    mobile: Mapped[str | None] = mapped_column(String(10))
    mobile_verified: Mapped[bool] = mapped_column(default=False)
    account_type: Mapped[str | None] = mapped_column(String(20))

    aadhaar_reference: Mapped[str | None] = mapped_column(String(255))
    aadhaar_last4: Mapped[str | None] = mapped_column(String(4))
    full_name: Mapped[str | None] = mapped_column(String(200))
    date_of_birth: Mapped[str | None] = mapped_column(String(20))
    gender: Mapped[str | None] = mapped_column(String(20))
    address: Mapped[str | None] = mapped_column(String(1000))
    id_photo: Mapped[bytes | None] = mapped_column(LargeBinary(MAX_PHOTO_BYTES))

    pan_masked: Mapped[str | None] = mapped_column(String(10))
    pan_name: Mapped[str | None] = mapped_column(String(200))
    details_confirmed: Mapped[bool] = mapped_column(default=False)
    email: Mapped[str | None] = mapped_column(String(254))
    occupation: Mapped[str | None] = mapped_column(String(100))
    selfie_verified: Mapped[bool] = mapped_column(default=False)
    account_number: Mapped[str | None] = mapped_column(String(12), unique=True)

    def progress(self) -> dict[str, bool]:
        return {
            "Mobile number": self.mobile_verified,
            "Account type": self.account_type is not None,
            "Aadhaar": self.full_name is not None,
            "PAN": self.pan_masked is not None,
            "Personal details": bool(self.details_confirmed and self.email and self.occupation),
            "Selfie": self.selfie_verified,
            "Account opened": self.account_number is not None,
        }


def create_tables() -> None:
    server = create_engine(server_url)
    with server.begin() as connection:
        name = settings.mysql_database.replace("`", "")
        connection.execute(text(f"CREATE DATABASE IF NOT EXISTS `{name}` CHARACTER SET utf8mb4"))
    server.dispose()
    Base.metadata.create_all(engine)
