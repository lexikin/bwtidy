"""Settings, visible secret reveals and a changing TOTP code in the Vault grid."""

import time
from datetime import UTC, datetime

from playwright.sync_api import Locator, Page, expect
from support.api import Api, rows_by_name
from support.pages import choose_account_action, grid, item_cell, search

DISPLAY = "/api/settings/display"
REVEAL_SECONDS = "secretRevealSeconds"


def wait_saved(api: Api, seconds: int) -> None:
    deadline = time.monotonic() + 10
    while api.get(DISPLAY)[REVEAL_SECONDS] != seconds:
        assert time.monotonic() < deadline, "the reveal timeout was not saved"
        time.sleep(0.2)


def header(page: Page, column: str) -> Locator:
    return page.locator(f'.ag-header-cell[col-id="{column}"]')


def read_totp(page: Page, item_id: str) -> str:
    page.wait_for_function(
        r"""id => /^\d{6}$/.test(
          document.querySelector(
            `[row-id="${id}"] [col-id="login.totp"] [data-testid="totp-code"]`
          )?.textContent ?? ''
        )""",
        arg=item_id,
    )
    return item_cell(page, item_id, "login.totp").get_by_test_id("totp-code").inner_text()


def test_the_display_timeout_applies_to_a_password_column_reveal(
    unlocked_page: Page, api: Api
) -> None:
    page = unlocked_page
    before = api.get(DISPLAY)[REVEAL_SECONDS]
    payroll = rows_by_name(api)["Payroll"]["id"]
    page.clock.install()
    try:
        choose_account_action(page, "Settings")
        timeout = page.get_by_role("spinbutton", name="Secret reveal timeout (seconds)", exact=True)
        expect(timeout).to_have_value(str(before))
        timeout.fill("15")
        timeout.press("Tab")
        wait_saved(api, 15)

        page.get_by_role("button", name="Vault", exact=True).click()
        grid(page)
        search(page, "Payroll")
        password = item_cell(page, payroll, "login.password")
        column = header(page, "login.password")
        show = column.get_by_role("button", name="Reveal passwords in column", exact=True)
        show.click()
        expect(password.get_by_role("button", name="Hide login.password")).to_be_visible()
        page.clock.fast_forward(16_000)
        expect(show).to_be_visible()
        expect(password.get_by_role("img", name="Hidden")).to_be_visible()
    finally:
        api.put(DISPLAY, {REVEAL_SECONDS: before})


def test_the_totp_column_shows_live_codes_until_hidden_when_the_timeout_is_zero(
    unlocked_page: Page, api: Api
) -> None:
    page = unlocked_page
    before = api.get(DISPLAY)[REVEAL_SECONDS]
    items = rows_by_name(api)
    first = items["Example Mail"]["id"]
    second = items["Example Forge"]["id"]
    try:
        api.put(DISPLAY, {REVEAL_SECONDS: 0})
        page.clock.install(time=datetime(2026, 12, 15, 12, 0, 5, tzinfo=UTC))
        page.reload()
        grid(page)
        search(page, "example")

        column = header(page, "login.totp")
        column.get_by_role("button", name="Reveal TOTP column", exact=True).click()
        target = item_cell(page, first, "login.totp")
        other = item_cell(page, second, "login.totp")
        for cell in (target, other):
            expect(cell.get_by_role("button", name="Hide login.totp")).to_be_visible()
            expect(cell.get_by_role("progressbar", name="TOTP code time remaining")).to_be_visible()
        count = target.get_by_role("progressbar", name="TOTP code time remaining")
        shown = read_totp(page, first)
        remaining = count.get_attribute("aria-valuetext")
        assert remaining is not None
        page.clock.fast_forward(1_000)
        expect(count).not_to_have_attribute("aria-valuetext", remaining)
        page.clock.fast_forward(30_000)
        expect(column.get_by_role("button", name="Hide TOTP column", exact=True)).to_be_visible()
        changed = read_totp(page, first) != shown
        assert changed, "the TOTP code did not change after a period"

        column.get_by_role("button", name="Hide TOTP column", exact=True).click()
        expect(target.get_by_role("img", name="Hidden")).to_be_visible()
        expect(other.get_by_role("img", name="Hidden")).to_be_visible()
    finally:
        api.put(DISPLAY, {REVEAL_SECONDS: before})
