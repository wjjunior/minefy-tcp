from src.validation.field_mapping import (
    FIELD_MAPPING,
    extract_local_value,
    extract_flespi_value,
    convert_value,
    values_match,
)


def test_field_mapping_has_entries():
    assert len(FIELD_MAPPING) > 20


def test_extract_local_value_flat():
    record = {"latitude": -23.55, "longitude": -46.63}
    assert extract_local_value(record, "latitude") == -23.55


def test_extract_local_value_nested():
    record = {"accelerometer": {"x": 0.1, "y": -0.2, "z": 0.98}}
    assert extract_local_value(record, "accelerometer.x") == 0.1


def test_extract_local_value_missing():
    record = {"latitude": -23.55}
    assert extract_local_value(record, "speed") is None


def test_extract_flespi_value_flat():
    msg = {"position.latitude": -23.55, "ident": "867959035419043"}
    assert extract_flespi_value(msg, "ident") == "867959035419043"


def test_extract_flespi_value_dotted():
    msg = {"position.latitude": -23.55}
    assert extract_flespi_value(msg, "position.latitude") == -23.55


def test_convert_mv_to_v():
    assert convert_value(12500, "mv_to_v") == 12.5


def test_convert_binary_string_to_int():
    result = convert_value("0000000100000010", "binary_to_int")
    assert result == 258


def test_convert_datetime_to_epoch():
    from datetime import datetime, timezone
    dt = datetime(2024, 4, 1, 12, 0, 0, tzinfo=timezone.utc)
    result = convert_value(dt, "datetime_to_epoch")
    assert result == dt.timestamp()


def test_convert_list_int_to_hex():
    result = convert_value([0, 1711929600, 120, 45], "list_int_to_hex")
    assert isinstance(result, str)


def test_convert_none_passthrough():
    assert convert_value(42, None) == 42


def test_values_match_exact():
    assert values_match(5, 5, "exact") is True
    assert values_match(5, 6, "exact") is False


def test_values_match_tolerance():
    assert values_match(-23.550001, -23.550002, 0.00001) is True
    assert values_match(-23.55, -23.56, 0.00001) is False


def test_values_match_timestamp_tolerance():
    assert values_match(1711929600, 1711929601, 1) is True
    assert values_match(1711929600, 1711929605, 1) is False
