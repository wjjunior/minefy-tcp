from src.protocol.tags import STANDARD_TAGS, get_tag


def test_imei_tag_exists():
    tag = get_tag(0x03)
    assert tag is not None
    assert tag["key"] == "imei"
    assert tag["length"] == 15


def test_datetime_tag_exists():
    tag = get_tag(0x20)
    assert tag is not None
    assert tag["key"] == "dateTime"
    assert tag["length"] == 4


def test_coordinates_tag_exists():
    tag = get_tag(0x30)
    assert tag is not None
    assert tag["key"] == "geodata"
    assert tag["length"] == 9


def test_speed_tag_exists():
    tag = get_tag(0x33)
    assert tag is not None
    assert tag["length"] == 4


def test_unknown_tag_returns_none():
    assert get_tag(0xFF) is None


def test_fe_indicator_exists():
    """The FE tag indicates extended tags section."""
    tag = get_tag(0xFE)
    assert tag is not None
    assert tag["key"] == "extended_indicator"
