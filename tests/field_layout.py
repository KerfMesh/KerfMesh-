"""Dimensions for built planner controls. Only number fields get the 10% reduction."""


def check_controls(root, selector='button:not(.km-spin button),.km-spin,input,select', *,
                   baseline=44, allow_hidden=False):
    issues = root.locator(selector).evaluate_all('''(nodes, {baseline, allowHidden}) => {
      const issues = []
      for (const el of nodes) {
        const h = el.getBoundingClientRect().height
        if (!h && allowHidden) continue
        const row = el.closest('.km-value')
        const label = el.id || el.className || el.tagName
        if (!row) {
          if (h < 44) issues.push([label, h])
          continue
        }
        if (Math.abs(h - baseline * 0.9) > 0.1) issues.push([label, h])
        if (!el.matches('input')) continue
        const style = getComputedStyle(el)
        const end = getComputedStyle(row.querySelector('.km-tools'))
        if (style.textAlign !== 'right' || style.borderTopLeftRadius !== '8px' ||
            end.borderTopRightRadius !== '8px') issues.push([label, 'alignment or corners'])
      }
      return issues
    }''', dict(baseline=baseline, allowHidden=allow_hidden))
    assert not issues, issues
