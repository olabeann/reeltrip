"""Build the guide from production tokens, icons and isolated application previews.

Never duplicate screen markup here: previews run the actual app and its stylesheet
cascade through the existing storage-isolated frontend entry.
"""
from pathlib import Path
from html import escape
import json
import hashlib
import re
from urllib.parse import quote
ROOT = Path(__file__).resolve().parents[2]


def build_design_system():
 source = (ROOT / 'src/assets/app.js').read_text()
 styles = (ROOT / 'src/assets/design-system.css').read_text()
 registry = re.search(r'function icon\(name,size=24\)\{const shapes=\{(.*?)\};return', source).group(1)
 shapes = dict(re.findall(r"(\w+):'([^']+)'", registry))
 def icon(name):
  return f'<svg xmlns="http://www.w3.org/2000/svg" class="rt-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{shapes[name]}</svg>'
 catalog = (ROOT / 'src/assets/catalog.js').read_text()
 screens = json.loads(re.search(r'window.REEL_SCREENS\s*=\s*(\[.*?\]);', catalog, re.S).group(1))
 # Read only the primary state registry; the file also contains transition data.
 states_source = (ROOT / 'src/frontend/state-catalog.js').read_text()
 states, _ = json.JSONDecoder().raw_decode(states_source.split('window.REEL_SCREEN_STATES=', 1)[1])
 options = []
 for screen in screens:
  route = screen['route']
  entry = 'preview-admin.html' if screen['role'] == 'admin' else 'preview.html'
  variants = states.get(route) or [{'id': 'default', 'label': '기본'}]
  items = []
  for state in variants:
   target = state.get("fixture", {}).get("hash", route)
   url = f"../src/frontend/{entry}?lang=ko&screen={quote(route)}&state={quote(state['id'])}#{target}"
   label = f"{screen['id']} · {screen['name']} · {state['label']}"
   selected = ' selected' if route == 'signup' and state == variants[0] else ''
   items.append(f'<option value="{escape(url)}"{selected}>{escape(label)}</option>')
  options.append(f'<optgroup label="{escape(screen["name"])}">{"".join(items)}</optgroup>')
 # Preserve responsive scopes and declaration order instead of flattening overrides.
 token_rows = []
 stack = []
 clean_styles = re.sub(r'/\*.*?\*/', '', styles, flags=re.S)
 body = ''
 for delimiter in re.split(r'([{}])', clean_styles):
  if delimiter not in ['{', '}']:
   body = delimiter
   continue
  if delimiter == '{':
   stack.append(body.rsplit(';', 1)[-1].strip())
  else:
   for name, value in re.findall(r'(--rt-[\w-]+)\s*:\s*([^;{}]+)', body):
    scope = ' → '.join(stack)
    swatch = f'<i class="token-swatch" style="background:{value.strip()}"></i>' if re.fullmatch(r'#[0-9A-Fa-f]{3,8}', value.strip()) else ''
    token_rows.append(f'<tr><td><code>{name}</code></td><td>{swatch}<code>{escape(value.strip())}</code></td><td><code>{escape(scope)}</code></td></tr>')
   if stack:
    stack.pop()
 # rt-journey-detail / rt-traveler-notes / rt-cost-breakdown: flat detail sections, neutral facts, compact total and included/excluded costs shared across proposal and booking.
 # rt-inline-action hover/pressed stays transparent with no shadow or movement; only the text/icon color changes.
 # rt-matching-card groups one request with neutral status, trip facts and text actions; rt-tabs-line and rt-inline-action are the shared quiet variants.
 # rt-request-card / rt-request-facts: two-column facts for start time, party size, language and traveler nationalities; missing nationalities display an em dash.
 # rt-refund-card: standalone refund heading/status, prominent fee amount, state-specific copy and full-width inquiry action; never nest inside amount cards.
 # Saved-place cards group their copy with --rt-space-1 (4px), independently of photo height.
 # rt-edit-dialog: fixed heading/actions with a scrolling form body; rt-selection-chip and rt-choice-picker--chips expose removable selections.
 # rt-choice-picker: selection summary becomes one search field when open; inline close, Escape and outside click collapse the bounded multi-select list.
 # Action spacing contract: empty states and standalone invitations use --rt-space-5 (24px).
 # Compact region/date selection sheets use --rt-space-4 (16px).
 # Cover direct buttons and action groups without stacking paragraph bottom margins.
 # Campaign poster/type are registered below from production markup; keep text in
 # the upper sky (10% inset, responsive 63.8px maximum), clear of traveler faces.
 # List shared classes only when production code actually refers to them.
 production = source + (ROOT / 'src/assets/access.js').read_text()
 components = sorted(name for name in set(re.findall(r'\.(rt-[\w-]+)', styles)) if re.search(r'(?<![\w-])' + re.escape(name) + r'(?![\w-])', production))
 html = (ROOT / 'tools/templates/design-system.html').read_text()
 # Bundle the guide layout with its HTML so cached legacy CSS cannot break it.
 layout_css = (ROOT / 'src/assets/ui-kit.css').read_text()
 html = html.replace('GUIDE_LAYOUT_CSS', layout_css)
 html = html.replace('DESIGN_STYLE_VERSION', hashlib.sha256(styles.encode()).hexdigest()[:12])
 html = html.replace('SCREEN_OPTIONS', ''.join(options))
 html = html.replace('TOKEN_ROWS', ''.join(token_rows))
 # Responsive contract: journey facts use one row per fact; tabs preserve whole words.
 # Admin fact labels reserve readable width on compact screens.
 # Operations navigation scrolls inside its surface; filter fields shrink on narrow viewports.
 # rt-consent-dialog uses compact 32px consent rows with a 4px gap.
 components = sorted(set(components) | {'rt-form-stack', 'rt-form-field', 'rt-form-guidance', 'rt-itinerary-day', 'rt-form-intro', 'rt-pagehead-actions', 'rt-prompt-dialog', 'rt-consent-dialog', 'rt-consent-link', 'rt-mode-header', 'rt-mode-switch-inline', 'rt-switch', 'rt-preference-row--switch', 'rt-tab-label', 'rt-journey-detail', 'trip-mode-tabs', 'rt-segmented-tabs'})
 # Operations web: subtle gray sidebar and white content surface with shared tokens.
 # Register the compact panel, filter and navigation variants.
 # rt-admin-filter shares a 44px control height and 80px action width via tokens.
 # rt-map-number-pin: teardrop silhouette, inset number, 44px hit area and tip anchored to location.
 # rt-stop-row: text-only itinerary card, with one vertically centered 44px menu action.
 # Text-button hover/pressed states stay transparent and shadowless; only text color changes.
 # rt-state-page / rt-state-secondary: shared empty illustration, full-width page action, quiet secondary link.
 components = sorted(set(components) | {'rt-proposal-card', 'rt-proposal-total', 'rt-floating-menu-item', 'rt-floating-action', 'rt-floating-action--close', 'rt-floating-menu-panel', 'rt-empty-card--compact', 'rt-card-borderless', 'rt-guest-gate-page', 'rt-card-inset', 'rt-google-map-embed', 'rt-map-photo-credits', 'rt-state-page', 'rt-state-secondary', 'signup-provider--kakao', 'signup-provider--google', 'signup-provider--apple', 'rt-mate-prompt', 'rt-stop-row', 'rt-map-number-pin', 'rt-context-menu', 'rt-context-menu-panel', 'rt-illustrated-prompt', 'rt-prompt-illustration', 'rt-card-with-menu', 'rt-card-primary-action', 'rt-empty-card-illustration', 'rt-empty-card--inline', 'rt-admin-panel', 'rt-admin-filter', 'rt-admin-sidebar', 'rt-admin-content', 'rt-admin-detail', 'rt-admin-info', 'rt-admin-review-form', 'rt-status-badge', 'rt-admin-dialog', 'rt-admin-row-actions'})
 # Text-button hover/pressed states stay transparent and shadowless; only text color changes.
 # rt-state-page / rt-state-secondary: shared empty illustration, full-width page action, quiet secondary link.
 components = sorted(set(components) | {'rt-state-page', 'rt-state-secondary', 'rt-admin-panel', 'rt-admin-filter', 'rt-admin-sidebar', 'rt-admin-content', 'rt-admin-detail', 'rt-admin-info', 'rt-admin-review-form', 'rt-status-badge', 'rt-admin-dialog', 'rt-admin-row-actions', 'rt-danger-outline', 'rt-admin-detail-toolbar', 'rt-report-choices', 'rt-admin-disclosure', 'rt-admin-action-form', 'rt-admin-history', 'rt-admin-narrative', 'rt-admin-attachments', 'rt-admin-amount', 'rt-admin-manage', 'rt-admin-detail-link', 'rt-admin-list'})
 html = html.replace('COMPONENT_LIST', ''.join(f'<li><code>{name}</code></li>' for name in components))
 html = html.replace('ICON_SAMPLES', ''.join(f'<div class="icon-sample">{icon(name)}<code>{name}</code></div>' for name in shapes))
 # Native form fields reuse the icon registry, without changing form semantics.
 css='/* Generated by build_design_system.py from icon(). */\n'
 for typ,name in [('email','mail'),('password','lock'),('search','search')]:
  svg=icon(name).replace('currentColor','#7B8188')
  css+=f':is(#app,#dialog,.ds-preview) input[type={typ}]'+'{background-image:url("data:image/svg+xml,'+quote(svg,safe='')+'");background-repeat:no-repeat;background-position:14px center;background-size:20px;padding-left:44px;}\n'
 # Dropdown indicators share the registry's stroke, shape and neutral palette.
 svg=icon('chevronDown').replace('currentColor','#7B8188')
 css+=':is(#app,#dialog,.ds-preview) select{appearance:none;padding-right:44px;background-image:url("data:image/svg+xml,'+quote(svg,safe='')+'");background-repeat:no-repeat;background-position:right 14px center;background-size:20px;}\n'
 css+=':is(#app,#dialog,.ds-preview) .rt-field input{background-image:none;padding-left:0;}\n'
 (ROOT/'src/assets/field-icons.css').write_text(css)
 (ROOT/'docs/design-guide.html').write_text(html)

if __name__=='__main__':build_design_system()
