"""Unlock, Log out with and without the CLI, the version in the menu."""

from playwright.sync_api import Page, expect
from support.api import Api
from support.login import EMAIL, SERVER, log_out, log_out_dialog, unlock, web_login, web_login_done
from support.pages import UNLOCK_TIMEOUT, grid, open_account_menu


def test_unlock_lands_in_the_grid(unlocked_page: Page):
    expect(unlocked_page.get_by_role("button", name="Account menu", exact=True)).to_be_visible()


def test_the_account_menu_shows_the_identity_first_and_contains_the_actions(
    unlocked_page: Page, api: Api
):
    version = api.get("/api/health")["version"]
    short_version = (
        version.rsplit(" (", 1)[1].removesuffix(")").split()[-1] if " (" in version else version
    )
    expect(
        unlocked_page.get_by_role("banner").get_by_text(short_version, exact=True)
    ).to_have_count(0)
    menu = open_account_menu(unlocked_page)
    email = menu.get_by_text(EMAIL, exact=True)
    server = menu.get_by_text(SERVER, exact=True)
    build = menu.get_by_text(f"# {short_version}", exact=True)
    expect(email).to_be_visible()
    expect(server).to_have_css("font-style", "italic")
    expect(build).to_have_attribute("title", version)
    email_box = email.bounding_box()
    server_box = server.bounding_box()
    build_box = build.bounding_box()
    settings_box = menu.get_by_role("menuitem", name="Settings", exact=True).bounding_box()
    assert email_box and server_box and build_box and settings_box
    assert email_box["y"] < server_box["y"] < build_box["y"] < settings_box["y"]
    for action in (
        "Settings",
        "Switch account",
        "About bwtidy",
        "Log out",
        "MCP token",
        "Color mode: System",
    ):
        expect(menu.get_by_role("menuitem", name=action, exact=True)).to_be_visible()
    expect(menu.get_by_role("menuitemcheckbox", name="MCP", exact=True)).to_be_visible()


def test_wrong_master_password_says_so(unlocked_page: Page):
    page = unlocked_page
    log_out(page)
    unlock(page, "not-the-master-password")
    expect(page.get_by_role("alert")).to_have_text("Wrong master password", timeout=UNLOCK_TIMEOUT)
    expect(page.locator(".ag-row")).to_have_count(0)


def test_log_out_shows_the_unlock_of_the_same_account(unlocked_page: Page):
    page = unlocked_page
    log_out(page)
    expect(page.get_by_role("button", name="Unlock", exact=True)).to_be_visible()
    expect(page.get_by_role("textbox", name="Master password", exact=True)).to_be_visible()
    expect(page.get_by_label("Server")).to_have_count(0)
    expect(page.get_by_text(f"Account {EMAIL} (vaultwarden)", exact=True)).to_be_visible()

    ## the worker exited with the session, the unlock starts the account's next one
    unlock(page)
    expect(page.get_by_text("Starting", exact=True)).to_be_visible()
    grid(page)


def test_log_out_cancel_keeps_the_session(unlocked_page: Page):
    page = unlocked_page
    dialog = log_out_dialog(page)
    expect(dialog).to_contain_text("Log out of bwtidy. Unsaved changes are written first.")
    dialog.get_by_role("button", name="Cancel").click()
    expect(dialog).to_have_count(0)
    menu = page.get_by_role("menu", name="Account", exact=True)
    expect(menu.get_by_role("menuitem", name="Log out", exact=True)).to_be_focused()
    page.keyboard.press("Escape")
    expect(page.locator(".ag-row").first).to_be_visible()
    page.reload()
    expect(page.locator(".ag-row").first).to_be_visible(timeout=UNLOCK_TIMEOUT)


def test_log_out_with_the_box_checked_shows_the_bitwarden_login(unlocked_page: Page):
    page = unlocked_page
    log_out_dialog(page, bitwarden=True).get_by_role("button", name="Log out", exact=True).click()
    expect(page.get_by_role("button", name="Log in", exact=True)).to_be_visible(
        timeout=UNLOCK_TIMEOUT
    )
    expect(page.get_by_label("Server")).to_have_value(SERVER)
    expect(page.get_by_label("Email")).to_have_value(EMAIL)
    expect(page.get_by_role("button", name="Unlock", exact=True)).to_have_count(0)

    web_login(page)
    assert web_login_done(page), "the web login failed"


def test_about_page_shows_the_version(unlocked_page: Page, api: Api):
    version = api.get("/api/health")["version"]
    assert version
    menu = open_account_menu(unlocked_page)
    expect(menu.get_by_role("menuitem", name="Log out of Bitwarden")).to_have_count(0)
    menu.get_by_role("menuitem", name="About bwtidy", exact=True).click()
    expect(unlocked_page.get_by_role("heading", name="About bwtidy")).to_be_visible()
    expect(unlocked_page.get_by_text(f"Version {version}", exact=True)).to_be_visible()
    expect(unlocked_page.get_by_role("link", name="Source code", exact=True)).to_have_attribute(
        "href", "https://github.com/tnek213/bwtidy"
    )
