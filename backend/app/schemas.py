# shapes of the json bodies the frontend sends us.
# pydantic checks types and ranges before any sql runs
from typing import Optional

from pydantic import BaseModel, Field, field_validator, model_validator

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
    # where the spot is, exactly one of:
    #   spot_id                    -> review a spot that already exists
    #   building_id + room_number  -> indoor spot in an existing room (found or created)
    #   latitude + longitude       -> new outdoor spot from a pin dropped on the map
    spot_id: Optional[int] = None
    building_id: Optional[int] = None
    room_number: Optional[str] = Field(default=None, max_length=10)
    # only used when room_number isn't in the building yet: the floor to create it on
    floor: Optional[str] = Field(default=None, max_length=10)
    # roughly the area around grounds, so pins can't be dropped somewhere random
    latitude: Optional[float] = Field(default=None, ge=38.015, le=38.065)
    longitude: Optional[float] = Field(default=None, ge=-78.535, le=-78.485)
    # name for a new spot (not needed when reviewing an existing one)
    spot_name: Optional[str] = Field(default=None, min_length=1, max_length=100)

    @field_validator("room_number", "floor", mode="before")
    @classmethod
    def trim(cls, v):
        # stray spaces would make "101 " a different room from "101"; blank becomes none
        if isinstance(v, str):
            v = v.strip()
            return v or None
        return v

    @model_validator(mode="after")
    def one_location(self):
        options = [
            self.spot_id is not None,
            self.building_id is not None or self.room_number is not None,
            self.latitude is not None or self.longitude is not None,
        ]
        if sum(options) != 1:
            raise ValueError("give exactly one of: spot_id, building_id + room_number, or latitude + longitude")
        if options[1] and (self.building_id is None or self.room_number is None):
            raise ValueError("an indoor spot needs both building_id and room_number")
        if options[2] and (self.latitude is None or self.longitude is None):
            raise ValueError("an outdoor spot needs both latitude and longitude")
        if self.spot_id is None and not self.spot_name:
            raise ValueError("a new spot needs a spot_name")
        return self


class Reaction(BaseModel):
    is_positive: bool  # true = thumbs up, false = thumbs down


class CommentCreate(BaseModel):
    text_body: str = Field(min_length=1, max_length=1000)


class ProfileUpdate(BaseModel):
    first_name: str = Field(min_length=1, max_length=50)
    last_name: str = Field(min_length=1, max_length=50)
    graduation_year: Optional[int] = Field(default=None, ge=1950, le=2035)
    student_status: str  # undergraduate, graduate, alumni, or faculty
