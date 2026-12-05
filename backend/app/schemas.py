# shapes of the json bodies the frontend sends us.
# pydantic checks types and ranges before any sql runs
from typing import Optional

from pydantic import BaseModel, Field

# matches the 0-5 check constraints on the review table
Score = Field(ge=0, le=5)


class ReviewScores(BaseModel):
    wifi_score: int = Score
    outlet_score: int = Score
    comfort_score: int = Score
    quietness_score: int = Score
    spaciousness_score: int = Score
    text_body: Optional[str] = Field(default=None, max_length=2000)


class ReviewCreate(ReviewScores):
    # where the spot is: an existing room in an existing building
    building_id: int
    room_number: str
    spot_name: str = Field(min_length=1, max_length=100)


class Reaction(BaseModel):
    is_positive: bool  # true = thumbs up, false = thumbs down


class CommentCreate(BaseModel):
    text_body: str = Field(min_length=1, max_length=1000)


class ProfileUpdate(BaseModel):
    first_name: str = Field(min_length=1, max_length=50)
    last_name: str = Field(min_length=1, max_length=50)
    graduation_year: Optional[int] = Field(default=None, ge=1950, le=2035)
    student_status: str  # undergraduate, graduate, alumni, or faculty
