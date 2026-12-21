<script lang="ts">
  import type { Snippet } from 'svelte'
  import { structure, type DocumentSnapshot } from '../sdk'

  let { doc, id, select, icon, partMode }: {
    doc: DocumentSnapshot; id: string; select: (id: string) => void
    icon: Snippet<[string]>; partMode: boolean
  } = $props()
  let query = $state('')
  let folded = $state.raw(new Set<string>())
  let tree = $derived(structure(doc.parts, query, folded))
</script>

<div class="part-search">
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
        <span>{row.group.name}</span>
      </button>
    {:else}
      <button
        style:padding-left={Math.min(row.depth, 6) * 12 + 8 + 'px'}
        class={{ active: id === row.part.id, off: doc.hidden.has(row.part.id) }}
        aria-pressed={id === row.part.id}
        title={row.part.name + (doc.hidden.has(row.part.id) ? " (hidden)" : "")}
        disabled={partMode && doc.hidden.has(row.part.id)}
        onclick={() => select(row.part.id)}
      >
        {@render icon('M12 2l9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10')}
        <span>{row.part.name}</span>
      </button>
    {/if}
  {:else}
    <p class="empty">No matching parts.</p>
  {/each}
</div>
