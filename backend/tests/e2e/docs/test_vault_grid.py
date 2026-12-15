"""The unlocked vault grid, the screenshot of README.md (docs/reference/ui.md, Vault)."""

from playwright.sync_api import Page, expect

from tests.support.docs_shots import shot, wait_for_grid


def test_vault_grid(unlocked_page: Page) -> None:
    page = unlocked_page
    types = page.get_by_role("tablist", name="Item type", exact=True)
    expect(types.get_by_role("tab", name="Logins", exact=True)).to_have_attribute(
        "aria-selected", "true"
    )
    wait_for_grid(page)
    ## the pointer left on the grid after the unlock shades a row and a column
    page.mouse.move(1000, 150)
    shot(page, "vault-grid")
