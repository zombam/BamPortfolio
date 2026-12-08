// One-time import: copies projects from the old Adobe Portfolio site
// (natchabam.myportfolio.com) into Sanity.
//
//   npm run import-old -- --dry     # read the old site, write the plan to
//                                   # scripts/.old-portfolio-plan.json, change nothing
//   npm run import-old              # download media, upload it, write documents
//
// What it does:
//   - Projects that already exist in Sanity (matched by slug, see PROJECTS)
//     only get their EMPTY fields filled: blocks, tools, fieldOfWork. Anything
//     already filled in is left alone. The H.A.N.D. is skipped entirely.
//   - Projects that don't exist yet are created with _id `project-old-<slug>`
//     and appended to a graphics projectGroup so they show on graphics.html.
//   - Videos come from Adobe's player. Only the rendition that player exposes
//     (usually 576p) can be downloaded; it's uploaded to Sanity as a file and
//     placed in an Image block with media type "video". Swap for originals in
//     the Studio later.
//   - Safe to re-run: deterministic ids, Sanity de-duplicates identical asset
//     uploads, and the local cache skips files already uploaded.
import {createClient} from '@sanity/client'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DRY = process.argv.includes('--dry')
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean)
const OLD = 'https://natchabam.myportfolio.com'
const CACHE_FILE = path.join(__dirname, '.old-portfolio-cache.json')
const PLAN_FILE = path.join(__dirname, '.old-portfolio-plan.json')

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || 'l4ak4e6v'
const dataset = process.env.SANITY_STUDIO_DATASET || 'production'
const token = process.env.SANITY_MIGRATE_TOKEN
if (!DRY && !token) {
  console.error('Missing SANITY_MIGRATE_TOKEN in sanity/.env (needed for a real run; --dry works without it).')
  process.exit(1)
}
const client = createClient({projectId, dataset, token, apiVersion: '2024-01-01', useCdn: false})

// ---------------------------------------------------------------------------
// Which old page goes where. `existing` = slug already in Sanity.
// `group`: which graphics projectGroup a NEW project joins ('design' = the one
// holding graphic-design-archive, 'video' = the one holding videography-archive).
// ---------------------------------------------------------------------------
const PROJECTS = [
  // Creative Computing → systems (already in Sanity)
  {old: 'spill', existing: 'spill', fow: ['3D', 'Motion design']},
  {old: 'umwelt', existing: 'umwelt', fow: ['Interaction design', 'Physical Computing']},
  {old: 'the-multi-minded-shape', existing: 'multimind', fow: ['Ai Systems', 'Interaction design']},
  {old: 'marine-pulse', existing: 'marine-pulse', fow: ['Interaction design', 'Generative systems']},
  {old: 'coral-bleaching-the-silent-decay', existing: 'coral-bleaching', fow: ['Interaction design']},
  {old: 'generative-plastic-lifeform', existing: 'plastic-lifeform', fow: ['Generative systems', 'Interaction design']},
  {old: 'thalassoscope', existing: 'thalassoscope', fow: ['Physical Computing', 'Interaction design']},
  // Graphic Design → graphics (new)
  {old: 'unsea-project', slug: 'unsea', group: 'design', fow: ['Graphic design', 'Illustration', 'Interaction design'], featured: true},
  {old: 'tsurito-reverse-able-bag-branding', slug: 'tsurito', group: 'design', fow: ['Branding', 'Graphic design']},
  {old: 'city-power-application-project', slug: 'city-power', group: 'design', fow: ['UI/UX']},
  {old: 'wise-eater-project', slug: 'wise-eater', group: 'design', fow: ['UI/UX']},
  {old: 'cu-connect-project', slug: 'cu-connect', group: 'design', fow: ['UI/UX']},
  {old: 'converse-online-store-website-redesign-project', slug: 'converse-redesign', group: 'design', fow: ['UI/UX', 'Graphic design']},
  {old: 'vactive-online-store-website', slug: 'vactive', group: 'design', fow: ['UI/UX', 'Graphic design']},
  {old: 'launch-stationary-branding-design', slug: 'launch-stationery', group: 'design', fow: ['Branding', 'Graphic design']},
  {old: 'zerowaste-factory-framework-infographic', slug: 'zerowaste-infographic', group: 'design', fow: ['Graphic design', 'Illustration']},
  {old: 'squid-splash-town', slug: 'squid-splash-town', group: 'design', fow: ['Illustration']},
  {old: 'aquarium-room', slug: 'aquarium-room', group: 'design', fow: ['Illustration']},
  // Videography → graphics (new)
  {old: 'tidal-frequencies', slug: 'tidal-frequencies', group: 'video', fow: ['Motion design', 'Generative systems']},
  {old: 'toyota-dream-car-art-contest-advertisement', slug: 'toyota-dream-car', group: 'video', fow: ['Motion design']},
  {old: '2021-new-year-ecard', slug: 'new-year-ecard-2021', group: 'video', fow: ['Motion design']},
  {old: 'ais-motion-graphic-collection', slug: 'ais-motion-graphics', group: 'video', fow: ['Motion design']},
  {old: 'pubg-esport-event', slug: 'pubg-esport-event', group: 'video', fow: ['Motion design']},
  {old: 'all-i-need-are-things-i-like-feat-hatsune-miku-mv', slug: 'miku-mv', group: 'video', fow: ['Motion design']},
]
// Old "archive" cards that the imported projects replace → set visible:false.
const HIDE = ['graphic-design-archive', 'videography-archive']
// Systems projects that exist but sit in no projectGroup (so they don't show).
const ADD_TO_SYSTEMS_GROUP = ['spill']

// ---------------------------------------------------------------------------
// HTML helpers
// ---------------------------------------------------------------------------
const UA = {headers: {'user-agent': 'Mozilla/5.0 (portfolio import script)'}}
async function getText(url) {
  const r = await fetch(url, UA)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.text()
}
const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
function htmlToText(html) {
  // keep link targets: "label (https://…)"
  html = html.replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
    const l = label.replace(/<[^>]+>/g, '').trim()
    return href.startsWith('http') && !l.includes(href) ? `${l} (${href})` : l
  })
  return decode(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li|h\d)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[​-‍﻿]/g, '')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
const largestFromSrcset = (ss) => {
  const parts = ss.split(',').map((x) => x.trim().split(/\s+/)).filter((p) => p[0])
  parts.sort((a, b) => parseInt(b[1] || 0) - parseInt(a[1] || 0))
  return parts[0] && parts[0][0]
}
const extOf = (url) => (url.split('?')[0].match(/\.(\w+)$/) || [])[1]?.toLowerCase()

// Parse one old project page into {title, subtitle, modules[]}
function parsePage(html) {
  const title = decode((html.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '')
    .replace(/<[^>]+>/g, '')
    .trim()
  const header = (html.match(/<header class="page-header[\s\S]*?<\/header>/) || [''])[0]
  const subtitle = htmlToText((header.match(/<p class="description">([\s\S]*?)<\/p>/) || [])[1] || '')
  const chunks = html.split(/<div class="project-module /).slice(1)
  const modules = []
  const seenVideos = new Set()
  for (const c of chunks) {
    const kind = c.slice(0, c.indexOf('"'))
    if (kind.includes(' text ')) {
      const inner = (c.match(/<div class="rich-text[^"]*module-text">([\s\S]*?)<\/div>\s*<\/div>\s*(?:$|<)/) || [])[1] || c
      const isSub = /class="(sub-title|title)"/.test(inner)
      const text = htmlToText(inner)
      if (text) modules.push({t: 'text', text, isSub})
    } else if (kind.includes(' image ')) {
      const orig = (c.match(/class="js-lightbox" data-src="([^"]+)"/) || [])[1]
      const ss = (c.match(/data-srcset="([^"]+)"/) || [])[1]
      const src = orig || (ss && largestFromSrcset(ss)) || (c.match(/data-src="([^"]+)"/) || [])[1]
      const caption = htmlToText((c.match(/<div class="[^"]*caption[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '')
      if (src) modules.push({t: 'image', src, caption})
    } else if (kind.includes('media_collection')) {
      const items = c.split('grid__item-container').slice(1)
      const imgs = []
      for (const it of items) {
        const ss = (it.match(/class="grid__item-image[\s\S]*?data-srcset="([^"]+)"/) || [])[1]
        const ds = (it.match(/class="grid__item-image[\s\S]*?data-src="([^"]+)"/) || [])[1]
        const src = (ss && largestFromSrcset(ss)) || ds
        if (src) imgs.push(src)
      }
      if (imgs.length) modules.push({t: 'gallery', imgs})
    } else if (kind.includes(' video ') || kind.includes(' embed ')) {
      const ccv = (c.match(/ccv\/([\w-]+)\/embed/) || [])[1]
      if (ccv && !seenVideos.has(ccv)) {
        seenVideos.add(ccv)
        modules.push({t: 'video', ccv})
      } else if (!ccv) {
        const src = (c.match(/<iframe[^>]+src="([^"]+)"/) || [])[1]
        if (src) modules.push({t: 'embed', src})
      }
    }
  }
  return {title, subtitle, modules}
}

// Resolve a CCV id to a downloadable mp4: try higher renditions under the same
// signed token, fall back to the one the player advertises.
async function ccvMp4(id) {
  const html = await getText(`https://www-ccv.adobe.io/v1/player/ccv/${id}/embed?api_key=BehancePro2View`)
  const m = html.match(/"mp4URL":\s*"([^"]+)"/)
  if (!m) throw new Error(`no mp4URL for video ${id}`)
  const base = m[1]
  for (const res of ['1080', '720']) {
    const url = base.replace(/_\d+\.mp4/, `_${res}.mp4`)
    if (url === base) continue
    const r = await fetch(url, {method: 'HEAD', ...UA}).catch(() => null)
    if (r && r.ok) return url
  }
  return base
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {}
const saveCache = () => fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 1))
async function upload(key, url, kind, filename) {
  if (cache[key]) return cache[key]
  if (DRY) return `dry:${key}`
  const r = await fetch(url, UA)
  if (!r.ok) throw new Error(`${r.status} downloading ${url}`)
  const buf = Buffer.from(await r.arrayBuffer())
  const asset = await client.assets.upload(kind, buf, {filename})
  cache[key] = asset._id
  saveCache()
  console.log(`    ↑ ${filename} (${(buf.length / 1e6).toFixed(1)} MB)`)
  return asset._id
}
async function imageMedia(url, caption) {
  const ext = extOf(url) || 'jpg'
  const name = url.split('/').pop().split('?')[0]
  const id = await upload(url.split('?')[0], url, 'image', name)
  return {
    _type: 'media',
    mediaType: ext === 'gif' ? 'gif' : 'image',
    image: {_type: 'image', asset: {_type: 'reference', _ref: id}},
    ...(caption ? {caption} : {}),
  }
}
async function videoMedia(ccv) {
  let id = cache[`ccv:${ccv}`]
  if (!id) {
    const url = DRY ? null : await ccvMp4(ccv)
    id = await upload(`ccv:${ccv}`, url, 'file', `${ccv}.mp4`)
  }
  return {_type: 'media', mediaType: 'video', video: {_type: 'file', asset: {_type: 'reference', _ref: id}}}
}

// ---------------------------------------------------------------------------
// Old modules → Sanity blocks
// ---------------------------------------------------------------------------
let k = 0
const key = () => `old${(k++).toString(36)}${Math.random().toString(36).slice(2, 6)}`
const looksLikeHeading = (m) =>
  !m.text.includes('\n') &&
  !/\(https?:/.test(m.text) && // a link line reads better in the body
  (m.isSub ? m.text.length <= 80 : m.text.length <= 60 && !/[.?!:]$/.test(m.text))
const isToolsHeading = (t) => /^tools\s*(&|and)\s*tech/i.test(t)
const toolsFrom = (t) =>
  t
    .split('\n')
    .map((l) => l.replace(/^[*\-•]\s*/, '').trim())
    .filter(Boolean)

async function buildBlocks(page, desc) {
  const blocks = []
  let tools = []
  let text = null // open textBlock
  const close = () => {
    if (text && (text.heading || text.paragraphs.length)) blocks.push(text)
    text = null
  }
  const mods = page.modules
  for (let i = 0; i < mods.length; i++) {
    const m = mods[i]
    if (m.t === 'text') {
      const norm = (s) => s.replace(/\W+/g, '').toLowerCase()
      if (desc && norm(m.text) === norm(desc)) continue // repeats the page intro
      if (isToolsHeading(m.text) && mods[i + 1]?.t === 'text') {
        tools = toolsFrom(mods[++i].text)
        continue
      }
      if (looksLikeHeading(m)) {
        close()
        text = {_key: key(), _type: 'textBlock', heading: m.text, paragraphs: []}
      } else {
        if (!text) text = {_key: key(), _type: 'textBlock', paragraphs: []}
        text.paragraphs.push(...m.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean))
      }
      continue
    }
    close()
    if (m.t === 'image') {
      blocks.push({_key: key(), _type: 'imageBlock', wide: true, media: await imageMedia(m.src, m.caption)})
    } else if (m.t === 'gallery') {
      for (let j = 0; j < m.imgs.length; j += 2) {
        if (j + 1 < m.imgs.length) {
          blocks.push({
            _key: key(),
            _type: 'imagePairBlock',
            media1: await imageMedia(m.imgs[j]),
            media2: await imageMedia(m.imgs[j + 1]),
          })
        } else {
          blocks.push({_key: key(), _type: 'imageBlock', media: await imageMedia(m.imgs[j])})
        }
      }
    } else if (m.t === 'video') {
      blocks.push({_key: key(), _type: 'imageBlock', wide: true, media: await videoMedia(m.ccv)})
    } else if (m.t === 'embed') {
      console.log(`    ⚠ skipping embed that can't be imported: ${m.src}`)
    }
  }
  close()
  return {blocks, tools}
}

const shortOf = (desc) => {
  if (!desc) return undefined
  const first = desc.split(/(?<=[.!?])\s/)[0]
  return first.length <= 140 ? first : first.slice(0, 137).replace(/\s+\S*$/, '') + '…'
}

// ---------------------------------------------------------------------------
async function run() {
  console.log(DRY ? '— DRY RUN: nothing will be uploaded or written —' : '— IMPORTING —')
  const NOT_DRAFT = `!(_id in path("drafts.**"))`
  const existing = await client.fetch(
    `*[_type=="project" && ${NOT_DRAFT}]{_id,"slug":slug.current,"blocks":count(blocks),tools,"fow":count(fieldOfWork),title}`,
  )
  const bySlug = Object.fromEntries(existing.map((p) => [p.slug, p]))
  const fowDocs = await client.fetch(`*[_type=="fieldOfWork" && ${NOT_DRAFT}]{_id,title}`)
  const fowId = Object.fromEntries(fowDocs.map((f) => [f.title.toLowerCase(), f._id]))
  const groups = await client.fetch(`*[_type=="projectGroup" && ${NOT_DRAFT}]{_id,portfolio,"refs":projects[]._ref,"slugs":projects[]->slug.current}`)
  const groupFor = {
    design: groups.find((g) => g.portfolio === 'graphics' && (g.slugs || []).includes('graphic-design-archive')),
    video: groups.find((g) => g.portfolio === 'graphics' && (g.slugs || []).includes('videography-archive')),
    systems: groups.find((g) => g.portfolio === 'systems'),
  }
  groupFor.design ||= groups.find((g) => g.portfolio === 'graphics')
  groupFor.video ||= groupFor.design

  const plan = {create: [], patch: [], fieldOfWork: [], groups: {}, hide: HIDE}
  const tx = client.transaction()

  // Field of work entries that don't exist yet
  const wanted = [...new Set(PROJECTS.flatMap((p) => p.fow))]
  for (const title of wanted) {
    if (fowId[title.toLowerCase()]) continue
    const _id = `fow-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
    fowId[title.toLowerCase()] = _id
    plan.fieldOfWork.push(title)
    tx.createIfNotExists({_id, _type: 'fieldOfWork', title})
  }
  const fowRefs = (list) => list.map((t) => ({_key: key(), _type: 'reference', _ref: fowId[t.toLowerCase()]}))
  const addToGroup = (g, docId) => {
    if (!g || (g.refs || []).includes(docId)) return
    g.refs = [...(g.refs || []), docId]
    plan.groups[g._id] = [...(plan.groups[g._id] || []), docId]
    tx.patch(g._id, (p) =>
      p.setIfMissing({projects: []}).insert('after', 'projects[-1]', [{_key: key(), _type: 'reference', _ref: docId}]),
    )
  }

  for (const cfg of PROJECTS) {
    if (ONLY.length && !ONLY.includes(cfg.old)) continue
    console.log(`→ ${cfg.old}`)
    const page = parsePage(await getText(`${OLD}/${cfg.old}`))
    const desc = page.subtitle || undefined
    const {blocks, tools} = await buildBlocks(page, desc)
    const counts = blocks.reduce((a, b) => ((a[b._type] = (a[b._type] || 0) + 1), a), {})
    console.log(`    ${JSON.stringify(counts)}${tools.length ? ` tools:${tools.length}` : ''}`)

    if (cfg.existing) {
      const doc = bySlug[cfg.existing]
      if (!doc) {
        console.log(`    ⚠ "${cfg.existing}" not found in Sanity, skipping`)
        continue
      }
      const set = {}
      if (!doc.blocks) set.blocks = blocks
      if (!(doc.tools || []).length && tools.length) set.tools = tools
      if (!doc.fow) set.fieldOfWork = fowRefs(cfg.fow)
      if (Object.keys(set).length) {
        tx.patch(doc._id, (p) => p.set(set))
        plan.patch.push({id: doc._id, slug: cfg.existing, set})
      } else console.log('    nothing empty to fill, left as is')
      if (ADD_TO_SYSTEMS_GROUP.includes(cfg.existing)) addToGroup(groupFor.systems, doc._id)
      continue
    }

    // New project
    const _id = `project-old-${cfg.slug}`
    if (bySlug[cfg.slug] && bySlug[cfg.slug]._id !== _id) {
      console.log(`    ⚠ slug "${cfg.slug}" already used by ${bySlug[cfg.slug]._id}, skipping`)
      continue
    }
    // hero = first image / gallery image / video on the page
    const first = page.modules.find((m) => m.t !== 'text' && m.t !== 'embed')
    let hero
    if (first?.t === 'image') hero = await imageMedia(first.src)
    else if (first?.t === 'gallery') hero = await imageMedia(first.imgs[0])
    else if (first?.t === 'video') hero = await videoMedia(first.ccv)
    // Don't repeat the hero as the first block when the page opens with it
    const body = blocks[0]?.media && first && first.t !== 'gallery' ? blocks.slice(1) : blocks
    const doc = {
      _id,
      _type: 'project',
      portfolio: 'graphics',
      title: page.title.replace(/\s+project$/i, ''),
      slug: {_type: 'slug', current: cfg.slug},
      hero,
      desc,
      shortDesc: shortOf(desc),
      tools,
      fieldOfWork: fowRefs(cfg.fow),
      blocks: body,
      visible: true,
      featuredHome: false,
      isFeatured: !!cfg.featured,
    }
    tx.createOrReplace(doc)
    plan.create.push(doc)
    addToGroup(groupFor[cfg.group], _id)
  }

  for (const slug of HIDE) {
    const doc = bySlug[slug]
    if (doc) tx.patch(doc._id, (p) => p.set({visible: false}))
  }

  fs.writeFileSync(PLAN_FILE, JSON.stringify(plan, null, 1))
  console.log(
    `\nPlan: create ${plan.create.length} projects, fill ${plan.patch.length} existing, ` +
      `add ${plan.fieldOfWork.length} Field of Work entries (${plan.fieldOfWork.join(', ')}), hide ${HIDE.join(', ')}.` +
      `\nFull plan written to ${path.relative(process.cwd(), PLAN_FILE)}`,
  )
  if (DRY) return
  await tx.commit()
  console.log('✓ Written to Sanity.')
}

run().catch((e) => {
  saveCache()
  console.error(e)
  process.exit(1)
})
