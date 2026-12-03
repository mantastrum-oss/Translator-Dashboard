from app.services.user_languages import languages_for


class _Query:
    def __init__(self, rows, calls):
        self.rows, self.calls = rows, calls

    def select(self, columns):
        self.calls.append(("select", columns))
        return self

    def in_(self, column, values):
        self.calls.append(("in", column, list(values)))
        return self

    def execute(self):
        return type("Result", (), {"data": self.rows})()


class _Client:
    def __init__(self, rows=None, fail=False):
        self.rows, self.fail, self.calls = rows or [], fail, []

    def table(self, name):
        if self.fail:
            raise RuntimeError("supabase down")
        self.calls.append(("table", name))
        return _Query(self.rows, self.calls)


def test_maps_user_ids_to_chosen_language():
    client = _Client(rows=[{"user_id": 111, "language_code": "lt"}, {"user_id": "222", "language_code": None}])
    assert languages_for(client, ["111", "222", "333"]) == {"111": "lt"}
    assert ("table", "user_languages") in client.calls
    assert ("in", "user_id", ["111", "222", "333"]) in client.calls


def test_no_client_or_no_ids_skips_lookup():
    assert languages_for(None, ["111"]) == {}
    client = _Client()
    assert languages_for(client, []) == {}
    assert client.calls == []


def test_lookup_failure_returns_empty():
    assert languages_for(_Client(fail=True), ["111"]) == {}
