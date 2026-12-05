# sets up the connection to the mysql database
import os

from dotenv import load_dotenv
from sqlalchemy import create_engine

load_dotenv()  # reads backend/.env into environment variables

# pool_pre_ping checks a connection is still alive before using it (cloud sql drops idle ones)
engine = create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)


def get_db():
    # one connection + transaction per request.
    # commits if the endpoint finishes, rolls back if it raises an error
    with engine.begin() as conn:
        yield conn


def to_dicts(result):
    # turns sql rows into plain dicts so fastapi can send them as json
    return [dict(row) for row in result.mappings().all()]


def to_dict(result):
    # same as to_dicts but for a single row (or none)
    row = result.mappings().first()
    return dict(row) if row else None
