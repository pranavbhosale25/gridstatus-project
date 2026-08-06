import os

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Local default uses libpq's peer auth (current OS user, unix socket) so no
# credentials are hardcoded. Override with DATABASE_URL in deployment.
DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql+psycopg:///dispatch"
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
