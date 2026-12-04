"""Data contract for code-free workflow generation."""
from enum import Enum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Key = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_]{0,29}$")]
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=75)]
Scalar = str | int | float | bool | None


class BlueprintModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class FieldKind(str, Enum):
    TEXT = "text"
    LONG_TEXT = "long_text"
    EMAIL = "email"
    NUMBER = "number"
    MONEY = "money"
    DATE = "date"
    TIME = "time"
    SELECT = "select"
    CHECKBOX = "checkbox"
    RELATION = "relation"


class WorkflowField(BlueprintModel):
    key: Key
    label: Label
    kind: FieldKind
    required: bool = True
    options: list[Label] = Field(default_factory=list, max_length=10)
    target: Key | None = None
    minimum: float | None = None

    @model_validator(mode="after")
    def validate_kind(self):
        if self.kind == FieldKind.SELECT and (not self.options or len(set(self.options)) != len(self.options)):
            raise ValueError("A select needs unique options")
        if self.kind != FieldKind.SELECT and self.options:
            raise ValueError("Options apply only to select fields")
        if (self.kind == FieldKind.RELATION) != bool(self.target):
            raise ValueError("Relations must identify a collection")
        if self.minimum is not None and self.kind not in {FieldKind.NUMBER, FieldKind.MONEY}:
            raise ValueError("Minimum applies only to numeric fields")
        return self


class WorkflowAction(BlueprintModel):
    label: Label
    field: Key
    value: Label | None = None
    delta: float | None = None
    when: list[Label] = Field(default_factory=list, max_length=10)

    @model_validator(mode="after")
    def single_operation(self):
        if (self.value is None) == (self.delta is None):
            raise ValueError("An action must set one value or add one delta")
        if self.delta is not None and (self.delta == 0 or abs(self.delta) > 10_000):
            raise ValueError("Invalid action amount")
        return self


class WorkflowCollection(BlueprintModel):
    key: Key
    label: Label
    singular: Label
    description: str = Field(default="", max_length=180)
    title_field: Key
    fields: list[WorkflowField] = Field(min_length=1, max_length=10)
    actions: list[WorkflowAction] = Field(default_factory=list, max_length=5)
    unique_together: list[Key] = Field(default_factory=list, max_length=4)
    ignore_conflict_value: Label | None = None
    status_field: Key | None = None
    sample_rows: list[dict[Key, Scalar]] = Field(default_factory=list, max_length=5)

    @model_validator(mode="after")
    def validate_collection(self):
        by_key = {field.key: field for field in self.fields}
        if len(by_key) != len(self.fields) or "orchestra_id" in by_key:
            raise ValueError("Field keys must be unique and cannot use orchestra_id")
        if self.title_field not in by_key or by_key[self.title_field].kind == FieldKind.RELATION:
            raise ValueError("A title must refer to an existing non-relation field")
        if len(set(self.unique_together)) != len(self.unique_together) or not set(self.unique_together) <= by_key.keys():
            raise ValueError("Unique fields must belong to the collection")
        if self.status_field and (self.status_field not in by_key or by_key[self.status_field].kind != FieldKind.SELECT):
            raise ValueError("Status must be a select field")
        if self.ignore_conflict_value and (not self.status_field or self.ignore_conflict_value not in by_key[self.status_field].options):
            raise ValueError("The excluded status must exist")
        for action in self.actions:
            field = by_key.get(action.field)
            if action.when and (not self.status_field or not set(action.when) <= set(by_key[self.status_field].options)):
                raise ValueError("Action availability must use valid statuses")
            if not field or (action.delta is not None and field.kind not in {FieldKind.MONEY, FieldKind.NUMBER}):
                raise ValueError("Action targets an incompatible field")
            if action.value is not None and (field.kind != FieldKind.SELECT or action.value not in field.options):
                raise ValueError("State actions must set a supported option")
        for row in self.sample_rows:
            if not row.keys() <= by_key.keys() or any(isinstance(value, str) and len(value) > 500 for value in row.values()):
                raise ValueError("Invalid sample row")
        return self


class WorkflowBlueprint(BlueprintModel):
    name: Label
    headline: str = Field(min_length=1, max_length=130)
    description: str = Field(min_length=1, max_length=280)
    color: Literal["indigo", "forest", "ember", "slate", "ocean"] = "indigo"
    collections: list[WorkflowCollection] = Field(min_length=1, max_length=5)
    limitations: list[Label] = Field(default_factory=list, max_length=8)

    @model_validator(mode="after")
    def validate_blueprint(self):
        keys = {collection.key for collection in self.collections}
        if len(keys) != len(self.collections):
            raise ValueError("Collection keys must be unique")
        for collection in self.collections:
            for field in collection.fields:
                if field.target and field.target not in keys:
                    raise ValueError("Relation targets a missing collection")
        return self
