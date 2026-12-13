// Sets the color mode the cookie holds before the first paint. A file of its own and not an
// inline script, which the gateway's Content-Security-Policy does not run.
var match = document.cookie.match(/(?:^|;\s*)bwtidy_color_mode=(light|dark)(?:;|$)/)
if (match) {
  document.documentElement.style.colorScheme = match[1]
}
