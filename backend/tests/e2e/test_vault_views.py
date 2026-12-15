"""Vault item-type views and the search in the app bar."""

import re

from playwright.sync_api import Page, expect
from support.api import Api, rows_by_name
from support.pages import item_cell, select_item_type


def test_the_type_views_limit_rows_and_their_columns(unlocked_page: Page, api: Api) -> None:
    page = unlocked_page
    rows = rows_by_name(api)
    controls = page.get_by_role("toolbar", name="Vault controls", exact=True)
    tabs = page.get_by_role("tablist", name="Item type", exact=True)
    for index, label in enumerate(
        ("All", "Logins", "Identities", "Cards", "Secure notes", "SSH keys")
    ):
        expect(tabs.get_by_role("tab").nth(index)).to_have_accessible_name(label)
    bar_box = controls.bounding_box()
    tabs_box = tabs.bounding_box()
    assert bar_box and tabs_box and bar_box["y"] <= tabs_box["y"]
    expect(tabs.get_by_role("tab", name="Logins", exact=True)).to_have_attribute(
        "aria-selected", "true"
    )
    expect(page.locator(".ag-header-cell[col-id='login.password']")).to_be_visible()
    select_item_type(page, "All")
    expect(page.locator(".ag-header-cell[col-id='login.password']")).to_have_count(0)

    select_item_type(page, "Cards")
    expect(item_cell(page, rows["Visa debit"]["id"], "card.number")).to_be_visible()
    expect(item_cell(page, rows["Media PC"]["id"], "name")).to_have_count(0)
    expect(page.locator(".ag-header-cell[col-id='login.password']")).to_have_count(0)

    select_item_type(page, "Secure notes")
    expect(item_cell(page, rows["Media PC"]["id"], "fields.user password")).to_be_visible()
    expect(page.locator(".ag-header-cell[col-id='card.number']")).to_have_count(0)
    expect(page.locator(".ag-header-cell[col-id='fields.BIOS Password']")).to_have_count(0)

    select_item_type(page, "All")
    expect(tabs.get_by_role("tab", name="All", exact=True)).to_have_attribute(
        "aria-selected", "true"
    )


def test_search_on_another_page_switches_to_the_result_type_and_focuses_the_row(
    unlocked_page: Page, api: Api
) -> None:
    page = unlocked_page
    target = rows_by_name(api)["Media PC"]["id"]
    page.get_by_role("button", name="Types", exact=True).click()
    search = page.get_by_role("combobox", name="Search vault", exact=True)
    ## One word is in the saved name and one is in the saved notes.
    search.fill("MEDIA living")
    result = page.get_by_role("option", name=re.compile(r"^Media PC\b"))
    expect(result).to_contain_text("Secure note")
    search.press("ArrowDown")
    search.press("Enter")

    tabs = page.get_by_role("tablist", name="Item type", exact=True)
    expect(tabs.get_by_role("tab", name="Secure notes", exact=True)).to_have_attribute(
        "aria-selected", "true"
    )
    name = item_cell(page, target, "name")
    expect(name).to_be_in_viewport()
    expect(name).to_be_focused()
    expect(search).to_have_value("")
