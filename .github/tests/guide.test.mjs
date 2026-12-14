import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');
const llms = read('llms.txt');
const readme = read('README.md');
const site = `https://${read('CNAME').trim()}/`;
const repo = 'https://github.com/205sla/entry-vibe-coding';
const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
const byType = type => graph.find(node => node['@type'] === type);
const page = byType('WebPage');
const captures = (text, re) => Array.from(text.matchAll(re), match => match[1]);

test('시작 링크, FAQ와 문서의 바로 가기가 실제 위치로 연결된다', () => {
  const ids = captures(html, /\sid="([^"]+)"/g);
  assert.equal(ids.length, new Set(ids).size, '중복 id');
  const anchors = captures(html, /href="#([^"]*)"/g);
  const links = captures(llms, /\]\((https:[^)]+)\)/g).filter(url => url.startsWith(site + '#'));
  for (const id of [...anchors, ...links.map(url => new URL(url).hash.slice(1))]) {
    assert.ok(ids.includes(id), `없는 대상 #${id}`);
  }
  for (const id of ['step1', 'existing', 'step2', 'questions', 'update', 'stuck', 'sources']) {
    assert.ok(anchors.includes(id), `바로 가기 #${id}`);
  }
  const faq = ids.filter(id => id.startsWith('faq-'));
  assert.ok(faq.length >= 7);
  for (const id of faq) assert.ok(anchors.includes(id), id);
});

test('세 복사 버튼이 화면에 보이는 줄바꿈과 원문을 가리킨다', () => {
  const prompts = new Map(Array.from(
    html.matchAll(/<pre id="([^"]+)"[^>]*><code>([^<]+)<\/code><\/pre>/g),
    ([, id, text]) => [id, text]
  ));
  const buttons = [...html.matchAll(/<button [^>]*data-target="([^"]+)"[^>]*>/g)];
  assert.deepEqual([...prompts.keys()], ['prompt-setup', 'prompt-setup-short', 'prompt-game']);
  assert.deepEqual(buttons.map(match => match[1]), [...prompts.keys()]);
  for (const [button, id] of buttons) {
    assert.ok(button.includes(`aria-controls="${id}"`));
    const lines = prompts.get(id).split('\n');
    assert.ok(lines.length >= 2);
    for (const line of lines) assert.ok(line && line === line.trim(), id);
  }
  const setup = prompts.get('prompt-setup');
  assert.ok(setup.includes(repo));
  for (const text of ['git clone', 'node -v', 'npm -v', 'git --version', '20.9', '22', '캐시', '승인']) {
    assert.ok(setup.includes(text), text);
  }
  const existing = prompts.get('prompt-setup-short');
  assert.doesNotMatch(existing, /git (clone|pull|reset)/);
  assert.match(existing, /node_modules가 있어도/);
  assert.match(existing, /Node.*npm.*Git.*먼저 물어봐/);
  for (const text of [setup, existing]) {
    assert.match(text, /AGENTS\.md.*CLAUDE\.md/);
    assert.match(text, /작품은 .*만들지 마/);
    assert.match(text, /npm\.cmd.*npx\.cmd/);
    assert.match(text, /npm run verify:setup/);
  }
  const game = prompts.get('prompt-game');
  for (const text of ['.ent', '좌우', '누르는 동안', '1점', '세 번째', '놓친 개수', '조작법', '직접 조작', '파일 위치']) {
    assert.ok(game.includes(text), text);
  }
});

test('설치 순서와 이미 받은 폴더의 갱신 방법을 안내한다', () => {
  const commands = html.match(/<ol class="commands">([\s\S]+?)<\/ol>/)[1];
  const steps = ['npm install', 'npm run setup', 'npx playwright install chromium', 'npm run verify:setup'];
  assert.deepEqual(captures(commands, /<code>(.+?)<\/code>/g), steps);
  const existing = html.match(/<pre id="prompt-setup-short"[^>]*><code>([^<]+)<\/code>/)[1];
  for (const doc of [existing, llms, readme]) {
    let index = -1;
    for (const step of steps) {
      const next = doc.indexOf(step, index + 1);
      assert.ok(next > index, step);
      index = next;
    }
  }
  assert.match(html, /git status --short --branch[\s\S]*?git pull --ff-only/);
  assert.match(html, /id="update"[\s\S]*?href="#existing"[\s\S]*?npm install/);
  assert.match(html, /play-check/);
  for (const text of [html, llms]) assert.doesNotMatch(text, /18\.18/);
});

test('대표 주소와 제목, 설명, 영상, 출처가 본문과 일치한다', () => {
  assert.equal(byType('WebSite').url, site);
  assert.equal(page.url, site);
  assert.ok(html.includes(`rel="canonical" href="${site}"`));
  assert.ok(read('robots.txt').includes(`Sitemap: ${site}sitemap.xml`));
  assert.ok(html.includes(`<title>${page.name}</title>`));
  assert.ok(html.includes(`name="description" content="${page.description}"`));
  assert.ok(html.includes(`property="og:image" content="${page.image}"`));
  assert.equal(page.about.codeRepository, repo);
  for (const url of page.citation) assert.ok(html.includes(`href="${url}"`), url);
  const video = byType('VideoObject');
  assert.equal(page.hasPart['@id'], video['@id']);
  assert.equal(video.url, 'https://www.youtube.com/watch?v=BsLaQeJpaKE');
  assert.ok(html.includes(`href="${video.url}"`));
  assert.ok(html.includes(`src="${video.embedUrl}"`));
  assert.ok(html.includes(`title="${video.name}"`));
  assert.ok(html.includes(`datetime="${video.uploadDate}"`));
  const [, minutes, seconds] = video.duration.match(/^PT(\d+)M(\d+)S$/);
  assert.ok(html.includes(`${minutes}분 ${seconds}초`));
});

test('검토 날짜와 확인한 하네스 버전이 문서 사이에 어긋나지 않는다', () => {
  const sitemap = read('sitemap.xml');
  const [, date, label] = html.match(/id="content-updated" datetime="([^"]+)">([^<]+)/);
  const [y, m, d] = date.split('-').map(Number);
  assert.equal(label, `${y}년 ${m}월 ${d}일`);
  assert.equal(page.lastReviewed, date);
  assert.equal(page.dateModified, date);
  assert.ok(sitemap.includes(`<loc>${site}</loc>`));
  assert.ok(sitemap.includes(`<lastmod>${date}</lastmod>`));
  assert.ok(llms.includes(date));
  const sha = html.match(/\/tree\/([a-f0-9]{40})"/)[1];
  assert.ok(llms.includes(`${repo}/tree/${sha}`));
  assert.ok(readme.includes(sha));
});
