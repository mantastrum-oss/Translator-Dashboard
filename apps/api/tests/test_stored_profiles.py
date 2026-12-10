from app.services import stored_profiles as module
from app.services.discord_users import avatar_url
from app.services.stored_profiles import stored_profiles


class _Query:
    def __init__(self, rows, calls):
        self.rows, self.calls = rows, calls

    def select(self, columns):
        self.calls.append(("select", columns))
        return self

    def in_(self, column, values):
        self.calls.append(("in", column, list(values)))
        self.rows = [row for row in self.rows if row["user_id"] in values]
        return self

    def range(self, start, end):
        self.calls.append(("range", start, end))
        self.rows = self.rows[start : end + 1]
        return self

    def execute(self):
        return type("Result", (), {"data": self.rows})()


class _Client:
    def __init__(self, rows=None, fail=False):
        self.rows, self.fail, self.calls = rows or [], fail, []

    def table(self, name):
        if self.fail:
            raise RuntimeError("relation discord_profiles does not exist")
        self.calls.append(("table", name))
        return _Query(list(self.rows), self.calls)


ROWS = [
    {"user_id": "111", "username": "alice", "display_name": "Alice", "avatar_hash": "abc"},
    {"user_id": "222", "username": "bob", "display_name": None, "avatar_hash": None},
]


def test_reads_every_saved_profile():
    profiles = stored_profiles(_Client(ROWS))
    assert profiles["111"].display_name == "Alice"
    assert profiles["111"].avatar_url == avatar_url("111", "abc")
    # No display name: the username; no avatar: Discord's default.
    assert profiles["222"].display_name == "bob"
    assert profiles["222"].avatar_url == avatar_url("222", None)


def test_reads_only_the_ids_asked_for():
    client = _Client(ROWS)
    assert list(stored_profiles(client, ["222", "999"])) == ["222"]
    assert ("in", "user_id", ["222", "999"]) in client.calls
    assert stored_profiles(client, []) == {}


def test_reads_past_the_1000_row_page(monkeypatch):
    monkeypatch.setattr(module, "PAGE_SIZE", 1)
    client = _Client(ROWS)
    assert len(stored_profiles(client)) == 2
    assert [call for call in client.calls if call[0] == "range"] == [("range", 0, 0), ("range", 1, 1), ("range", 2, 2)]


def test_no_supabase_or_missing_table_gives_no_names():
    assert stored_profiles(None) == {}
    assert stored_profiles(_Client(fail=True)) == {}
