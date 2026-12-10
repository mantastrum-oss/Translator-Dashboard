from app.services import user_languages
from app.services.user_languages import all_languages


class _Query:
    def __init__(self, rows, calls):
        self.rows, self.calls = rows, calls
        self.window = (0, len(rows))

    def select(self, columns):
        self.calls.append(("select", columns))
        return self

    def range(self, start, end):
        self.calls.append(("range", start, end))
        self.window = (start, end + 1)
        return self

    def execute(self):
        return type("Result", (), {"data": self.rows[self.window[0] : self.window[1]]})()


class _Client:
    def __init__(self, rows=None, fail=False):
        self.rows, self.fail, self.calls = rows or [], fail, []

    def table(self, name):
        if self.fail:
            raise RuntimeError("supabase down")
        self.calls.append(("table", name))
        return _Query(self.rows, self.calls)


def test_maps_every_user_to_chosen_language():
    client = _Client(rows=[{"user_id": 111, "language_code": "lt"}, {"user_id": "222", "language_code": None}])
    assert all_languages(client) == {"111": "lt"}
    assert ("table", "user_languages") in client.calls


def test_reads_past_the_1000_row_page(monkeypatch):
    monkeypatch.setattr(user_languages, "PAGE_SIZE", 2)
    client = _Client(rows=[{"user_id": str(n), "language_code": "en"} for n in range(5)])
    assert len(all_languages(client)) == 5
    assert [call for call in client.calls if call[0] == "range"] == [("range", 0, 1), ("range", 2, 3), ("range", 4, 5)]


def test_no_client_skips_lookup():
    assert all_languages(None) == {}


def test_lookup_failure_returns_empty():
    assert all_languages(_Client(fail=True)) == {}
