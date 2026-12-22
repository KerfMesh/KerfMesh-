<script lang="ts">
  import type { Snippet } from 'svelte'
  import { structure, type DocumentSnapshot } from '../sdk'

  let { doc, id, select, toggle, icon, inspect, partMode }: {
    toggle: (id: string) => void; doc: DocumentSnapshot; id: string; select: (id: string) => void
    inspect?: (id: string) => void; icon: Snippet<[string]>; partMode: boolean
  } = $props()
  let query = $state('')
  let folded = $state.raw(new Set<string>())
  let tree = $derived(structure(doc.parts, query, folded))
</script>

<div class="part-search">
  {@render icon('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6')}
  <input type="search" aria-label="Search parts" placeholder="Search parts…" bind:value={query} />
  <small>{tree.count} / {doc.parts.length}</small>
</div>
<div class="tree">
  {#each tree.rows as row ('part' in row ? 'p' + row.part.id : row.group.id)}
    {#if 'group' in row}
      <button class="branch" style:padding-left={Math.min(row.depth, 6) * 12 + 8 + 'px'} aria-expanded={row.expanded}
        disabled={!!query.trim()} onclick={() => {
          const next = new Set(folded)
          if (row.expanded) next.add(row.group.id)
          else next.delete(row.group.id)
          folded = next
        }}>
        {@render icon(row.expanded ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6')}
        {@render icon('M2 6q0-2 2-2h6l2 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 10h20')}
        <span>{row.group.name}</span>
      </button>
    {:else}
      <div class="leaf" style:padding-left={Math.min(row.depth, 6) * 12 + 'px'}>
        <button
          class={{ active: id === row.part.id, off: doc.hidden.has(row.part.id) }}
          aria-pressed={id === row.part.id}
          title={row.part.name + (doc.hidden.has(row.part.id) ? " (hidden)" : "")}
          disabled={partMode && doc.hidden.has(row.part.id)}
          onclick={() => select(row.part.id)}
        >
          {@render icon('M12 2l9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10')}
          <span>{row.part.name}</span>
        </button>
        {#if inspect}
          <button class="eye" aria-label={'Part properties for ' + row.part.name} title="Part properties"
            onclick={() => inspect?.(row.part.id)}>
            {@render icon('M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18Zm0 5v.3M11 11h1v5h1')}
          </button>
        {/if}
        <button class="eye" aria-label={(doc.hidden.has(row.part.id) ? 'Show ' : 'Hide ') + row.part.name}
          title={doc.hidden.has(row.part.id) ? 'Show part' : 'Hide part'} onclick={() => toggle(row.part.id)}>
          {@render icon(doc.hidden.has(row.part.id)
            ? 'M3 3l18 18M9 5.5Q16 3 22 12l-3 4M5 8l-3 4q5 9 14 6'
            : 'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z')}
        </button>
      </div>
    {/if}
  {:else}
    <p class="empty">No matching parts.</p>
  {/each}
</div>
