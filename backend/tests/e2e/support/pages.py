"""Helpers for the grid page and its dialogs: waiting for rows, finding cells, typing, pointing.

Plain functions that take a Playwright page or locator, none of them reads the environment.
"""

import contextlib
import re
import time

from playwright.sync_api import Locator, Page, expect

## an unlock runs the KDF and loads the vault, a web login also runs bw login first
UNLOCK_TIMEOUT = 120_000
TIMEOUT = 30_000


def open_account_menu(page: Page) -> Locator:
    page.get_by_role("button", name="Account menu", exact=True).click()
    return page.get_by_role("menu", name="Account", exact=True)


def choose_account_action(page: Page, name: str | re.Pattern[str]) -> None:
    open_account_menu(page).get_by_role("menuitem", name=name, exact=True).click()


def grid(page: Page) -> None:
    """Wait until Vault loads, even if the current type has no items."""
    expect(page.get_by_role("tablist", name="Item type", exact=True)).to_be_visible(
        timeout=UNLOCK_TIMEOUT
    )


def shown_tooltip(page: Page) -> Locator:
    """AG Grid keeps a fading tooltip in the page with ag-tooltip-hiding, so skip it."""
    return page.locator(".ag-tooltip:not(.ag-tooltip-hiding)")


## the centre of the element when it is the element (or its child) there, else scroll it to the
## middle of the grid and answer null
CENTRE_IN_VIEW = """element => {
    const box = element.getBoundingClientRect()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    const there = document.elementFromPoint(x, y)
    if (there && element.contains(there)) {
        return [x, y]
    }
    element.scrollIntoView({ block: 'center', inline: 'center' })
    return null
}"""


def point_at(page: Page, target: Locator) -> None:
    """Move the mouse onto the target's centre as a person does.

    The mouse leaves the grid first, so the target gets a mouseenter of its own. A target out of
    view scrolls to the middle of the grid, one in view (a pinned cell too) does not move. The
    mouse goes to the centre only once the target has held still there for 300 ms, as the rows
    slide after a filter and the grid's scroll areas follow each other a frame later. Playwright's
    hover() scrolls a pinned cell, and waits only two animation frames for the target to hold still.
    """
    page.mouse.move(0, 0)
    deadline = time.monotonic() + 10
    readings: list[list[float] | None] = []
    while len(readings) < 3 or readings[-1] is None or len(set(map(str, readings[-3:]))) > 1:
        assert time.monotonic() < deadline, "the target did not hold still in view"
        readings.append(target.evaluate(CENTRE_IN_VIEW))
        page.wait_for_timeout(150)
    centre = readings[-1]
    page.mouse.move(centre[0], centre[1])


def hover_tooltip(page: Page, target: Locator) -> Locator:
    """Point at the target until AG Grid shows a tooltip, and answer it.

    Every reload of the rows (after a commit, also the auto-commit of a list a commit queued)
    refreshes the cells, and AG Grid hides a shown tooltip then and shows it again only at the
    next mouseenter. A person moves the mouse off and back on, so this points again when no
    tooltip shows. A target without one comes back with none after the tries.
    """
    tooltip = shown_tooltip(page)
    for _ in range(4):
        point_at(page, target)
        with contextlib.suppress(AssertionError):
            ## 500 ms of tooltipShowDelay, with room for a busy laptop
            expect(tooltip).to_be_visible(timeout=3000)
            return tooltip
    return tooltip


def cell(page: Page, item: str, column: str) -> Locator:
    """The cell of an item's column, found through the row of its name cell.

    Filters the name column, so the row is the only one or one of few.
    """
    search(page, item)
    name = page.locator(".ag-cell[col-id='name']").get_by_text(item, exact=True)
    expect(name).to_have_count(1)
    row = name.locator("xpath=ancestor::*[@row-id][1]").get_attribute("row-id")
    return page.locator(f".ag-row[row-id='{row}'] .ag-cell[col-id='{column}']")


def pick(scope: Page | Locator, combobox: str, option: str | re.Pattern[str]) -> None:
    """Open the combobox (a MUI select) in scope and click the option, which is on the page."""
    page = scope if isinstance(scope, Page) else scope.page
    scope.get_by_role("combobox", name=combobox).click()
    page.get_by_role("option", name=option, exact=True).click()


def coordinate_row(editor: Locator, number: int) -> Locator:
    """The template editor's coordinate row number (counted from 1)."""
    return editor.get_by_role("group", name=f"Coordinate row {number}", exact=True)


def add_coordinate(editor: Locator, option: str) -> int:
    """Add a coordinate row to the template editor and pick an option, answer the row's number.

    The option is named like the list shows it: `fields.user, Text`, `login.totp, Built-in,
    hidden` or `New field…`. The new row's options open on their own.
    """
    editor.get_by_role("button", name="Add coordinate").click()
    number = editor.get_by_role("group").count()
    editor.page.get_by_role("option", name=option, exact=True).click()
    return number


def add_new_field(editor: Locator, name: str, field_type: str = "Text") -> int:
    """Add a field no item has to the template editor (New field…), answer the row's number."""
    number = add_coordinate(editor, "New field…")
    editor.get_by_label(f"New field name {number}", exact=True).fill(name)
    if field_type != "Text":
        pick(coordinate_row(editor, number), "Field type", field_type)
    return number


## Count item rows. A fading row can still be in the DOM, and the add row is pinned.
ROW = ".ag-row:not(.ag-opacity-zero, .ag-full-width-row)"
## how long AG Grid's row animation keeps a leaving row (about 300 ms seen)
ROW_ANIMATION = 400
## what a masked secret cell shows (MASK in frontend/src/shared/values.ts)
MASK = "•" * 8
## a cell with a queued value the vault does not hold yet
QUEUED = re.compile(r"\bbw-queued-cell\b")


def settle(page: Page) -> None:
    """Wait until the rows' animation after a search, filter or sort is over."""
    page.wait_for_timeout(ROW_ANIMATION)
    page.wait_for_function(
        """() => {
            const rows = [...document.querySelectorAll('.ag-row')]
            const ids = rows.map(row => row.getAttribute('row-id'))
            return new Set(ids).size === ids.length
        }"""
    )


def select_item_type(page: Page, name: str) -> None:
    tabs = page.get_by_role("tablist", name="Item type", exact=True)
    tab = tabs.get_by_role("tab", name=name, exact=True)
    tab.click()
    expect(tab).to_have_attribute("aria-selected", "true")
    settle(page)


def open_column_chooser(page: Page) -> Locator:
    toolbar = page.get_by_role("toolbar", name="Vault controls")
    toolbar.get_by_role("button", name=re.compile(r"^Columns\b")).click()
    return page.get_by_role("dialog", name="Columns", exact=True)


def show_all_vault_columns(page: Page) -> None:
    """Opt into the wide grid for a workflow that uses fields across item types."""
    select_item_type(page, "All")
    chooser = open_column_chooser(page)
    template = chooser.get_by_role("checkbox", name="template", exact=True)
    template_shown = template.is_checked()
    show_all = chooser.get_by_role("button", name="Show all", exact=True)
    if show_all.is_enabled():
        show_all.click()
    template.set_checked(template_shown)
    page.keyboard.press("Escape")
    expect(chooser).to_be_hidden()


def show_template(page: Page) -> None:
    chooser = open_column_chooser(page)
    chooser.get_by_role("checkbox", name="template", exact=True).check()
    page.keyboard.press("Escape")
    expect(chooser).to_be_hidden()


def set_hide_empty_columns(page: Page, enabled: bool = True) -> None:
    chooser = open_column_chooser(page)
    chooser.get_by_role("switch", name="Hide empty columns").set_checked(enabled)
    page.keyboard.press("Escape")
    expect(chooser).to_be_hidden()
    ## The grid's scroll area can keep the old width for a moment after the change.
    page.wait_for_function(
        """() => {
            const area = document.querySelector('.ag-grid-viewport')
            const bar = document.querySelector('.ag-body-horizontal-scroll-viewport')
            return area && bar && area.scrollWidth <= bar.scrollWidth
        }"""
    )
    settle(page)


def row(page: Page, item_id: str) -> Locator:
    return page.locator(f'{ROW}[row-id="{item_id}"]')


def item_cell(page: Page, item_id: str, column: str) -> Locator:
    """The grid cell of an item by its id in a column, leaving filters untouched."""
    return row(page, item_id).locator(f'.ag-cell[col-id="{column}"]')


def filter_button(page: Page, column: str) -> Locator:
    """The filter button, also when two columns have the same heading."""
    header = page.locator(f'.ag-header-cell[col-id="{column}"]')
    return header.get_by_role("button", name=re.compile(r"^Filter by "))


def column_filter(page: Page, column: str) -> Locator:
    filter_button(page, column).click()
    return page.get_by_role("dialog", name=re.compile(r"^Filter by "))


def filter_values(page: Page, column: str, *values: str) -> None:
    """Keep the rows with any of the chosen values."""
    dialog = column_filter(page, column)
    dialog.get_by_role("checkbox", name="Select all", exact=True).uncheck()
    for value in values:
        dialog.get_by_role("checkbox", name=value, exact=True).check()
    dialog.get_by_role("button", name="Apply", exact=True).click()
    settle(page)


def filter_format(page: Page, column: str, option: str) -> None:
    dialog = column_filter(page, column)
    pick(dialog, "Format", option)
    dialog.get_by_role("button", name="Apply", exact=True).click()
    settle(page)


def search(page: Page, text: str, column: str = "name") -> None:
    """Keep the rows whose saved value in the column contains the search words."""
    dialog = column_filter(page, column)
    dialog.get_by_role("searchbox", name="Search", exact=True).fill(text)
    dialog.get_by_role("button", name="Apply", exact=True).click()
    settle(page)


def type_into(page: Page, item_id: str, column: str, value: str) -> None:
    """Edit a text cell inline: Enter opens the editor, Enter saves."""
    target = item_cell(page, item_id, column)
    target.click()
    page.keyboard.press("Enter")
    page.locator(".ag-cell-inline-editing input").fill(value)
    page.keyboard.press("Enter")
    expect(target).to_have_class(QUEUED)


def editor(page: Page) -> Locator:
    """An open cell editor or edit dialog, inline or as a popup."""
    return page.locator(".ag-cell-inline-editing, .ag-popup-editor").or_(page.get_by_role("dialog"))
