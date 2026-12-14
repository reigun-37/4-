// 채보 진행 (Day 9에 main.js에서 분리). 그리기와 터치는 모른다.
// 채보 읽기·시작·멈춤, 노트 목록, 판정 연결, 자동 플레이, 데모 노트 만들기를 맡는다.
// 노트는 판정 시각(time)만 가진다. 화면 위치는 js/game/view.js가 매 프레임 계산한다.

import { Judge } from './judge.js';
import { ScrollMap } from './scrollmap.js';
import { GimmickTimeline } from './timeline.js';
import { DemoSpawner } from './demo.js';
import { AutoPlayer } from './autoplay.js';
import { loadChart, parseChart, chartKey } from '../chart/chart.js';
import { cutSection } from './practice.js';

export class ChartPlay {
  // opts: { demoMode, autoMode, tickText, travelMs }
  constructor(config, opts, clock, audio, hitSound) {
    this.config = config;
    this.opts = opts;
    this.clock = clock;
    this.audio = audio;
    this.hitSound = hitSound;
    this.notes = [];                  // { key, time, judged(판정 이름, 없으면 아직) } (+ 롱노트 칸)
    this.judge = new Judge(config);   // 판정·콤보·점수 (롱노트 틱·끝 포함)
    this.flashes = [];                // 맞힌 노트 번쩍임 { key, at, soft }
    this.sparks = [];                 // 빛 조각 (Day 67) { key, at, big(Perfect), seed }
    this.lasers = [];                 // 레이저 발사 연출 { key, at } (Day 43)
    this.scroll = new ScrollMap();    // 노트 화면 위치 (배속 1). 채보를 시작하면 기믹 타임라인(pos가 같음)으로 바뀜 (Day 36)
    this.timeline = null;             // 기믹 타임라인 (Day 36, js/game/timeline.js)
    this.demo = new DemoSpawner(config.demo);
    this.demoOn = opts.demoMode;
    this.bot = new AutoPlayer(config.autoplay);
    this.chart = null;                // 읽은 채보 (loadChart 결과)
    this.chartError = '';             // 채보 파일 문제 (화면에 보여 줌)
    this.status = 'loading';          // 채보 진행: loading | ready | playing | done | error
    this.startAt = 0;                 // 채보 0초가 되는 게임 시각 (ms)
    this.layout = null;               // 화면 배치 (면·레인 → 키 번호 바꿀 때 씀)
    this.nextClick = 0;               // 메트로놈: 다음에 예약할 박자 번호 (Day 11)
  }

  // 채보 파일 읽기. 면·레인 번호가 화면 배치와 맞는지도 미리 확인한다.
  // src: 채보 파일 주소, 또는 { data: 채보 내용 } (Day 30: 에디터에서 온 채보)
  load(src) {
    const tick = this.config.longNote.tickBeats;
    const loading = typeof src === 'string' ? loadChart(src, tick) : Promise.resolve().then(() => parseChart(src.data, tick));
    loading.then((chart) => {
      const busyUntil = new Map(); // 키 → 그 키 롱노트가 끝나는 시각 (같은 레인에서 롱노트와 겹치는 노트 찾기)
      for (const [i, n] of chart.notes.entries()) {
        let k;
        try { k = chartKey(this.layout, n.side, n.lane); } catch (e) { throw new Error(`${i + 1}번째 노트(시간순): ${e.message}`); }
        if (n.time <= (busyUntil.get(k) ?? -Infinity)) throw new Error(`${i + 1}번째 노트(시간순): 같은 레인의 롱노트와 겹침`);
        if (n.type === 'long') busyUntil.set(k, n.endTime);
      }
      // 연습 모드 (Day 27): 고른 마디 구간만 남김
      const p = this.opts.practice;
      this.chart = p ? cutSection(chart, p.from, p.to, this.config.practice.beatsPerBar) : chart;
      this.cutShiftSec = p ? chart.offset - this.chart.offset : 0; // 곡의 몇 초 지점이 구간 0초인지 (음악 맞추기, Day 69)
      this.status = 'ready';
    }).catch((e) => {
      this.chartError = e.message;
      this.status = 'error';
    });
  }

  // 채보 시작: 지금부터 config.chartLeadMs 뒤가 채보의 0초
  start(now) {
    const c = this.chart;
    this.startAt = now + this.config.chartLeadMs;
    this.notes = c.notes.map((n) => {
      const note = { key: chartKey(this.layout, n.side, n.lane), time: this.startAt + n.time, type: n.type };
      // 함정 (Day 41): 누르면 감점, 안 누르면 아무 일 없음 (전체 노트 수에 안 셈)
      if (n.attr === 'trap' && n.type === 'tap') note.trap = true;
      // 레이저 (Day 43): 판정은 탭 그대로, 맞히면 반대편 판정선까지 빛줄기 (모서리 노트는 없음)
      if (n.attr === 'laser' && n.type === 'tap' && n.side !== 'corner') note.laser = true;
      // 롱→탭 (Day 41): 롱노트처럼 보이지만 판정은 탭 하나 (누른 순간 끝). 몸통 그리기용 끝 시각만 남김
      if (n.attr === 'longToTap' && n.type === 'long') {
        Object.assign(note, { type: 'tap', fakeEnd: this.startAt + n.endTime });
        return note;
      }
      // 탭→롱 (Day 41): 판정은 롱노트 그대로, 누르기 전엔 탭처럼 보임 (몸통·꼬리 숨김, view.js)
      if (n.attr === 'tapToLong' && n.type === 'long') note.tapToLong = true;
      if (n.type === 'long') {
        // hold: 'wait'(시작 전) | 'holding'(누르는 중) | 'released'(뗌, 다시 잡기 기다림)
        //       | 'missed'(시작이나 중간을 놓침, 다시 잡기 기다림) | 'done'(끝 판정 받음) | 'broken'(실패)
        Object.assign(note, { endTime: this.startAt + n.endTime, ticks: n.ticks.map((t) => this.startAt + t), tickIdx: 0, hold: 'wait' });
      }
      return note;
    });
    // 기믹 타임라인 (Day 36): 채보의 기믹 구간을 게임 시각으로. 노트 화면 위치는 이 스크롤 맵으로 (판정 시각은 그대로)
    this.timeline = new GimmickTimeline(c.gimmicks, this.startAt, this.config.gimmick);
    this.scroll = this.timeline;
    this.lasers = [];
    this.judge.reset();
    this.judge.showTickText = this.opts.tickText;
    this.judge.setTotal(Judge.unitCount(this.notes));
    this.flashes = [];
    this.sparks = [];
    this.nextClick = 0;
    this.status = 'playing';
    this.onStart?.(this.startAt, now); // 음악 맞춰 틀기 (Day 31, 에디터 해보기)
  }

  stop() {
    this.notes = [];
    this.status = 'ready';
  }

  // 가운데 원을 눌렀을 때: 데모는 멈춤/다시 시작 (채보가 끝난 뒤 다시 시작은 Day 24부터 결과 화면 버튼으로)
  // (Day 22부터 채보는 화면이 열리면 자동 시작, 플레이 중 가운데는 길게 눌러 일시정지 → js/game/pause.js)
  centerPressed(now) {
    if (this.opts.demoMode) {
      // (이미 나온 노트는 끝까지 날아가고, 새 노트만 멈춤)
      this.demoOn = !this.demoOn;
      this.demo.reset();
    }
  }

  // 키를 누름 (k: layout.keys 번호). 맞힌 노트는 판정선 번쩍임
  press(k, now) {
    const note = this.judge.press(this.notes, k, now);
    if (note) this.flashes.push({ key: note.key, at: now });
    if (note?.judged === 'Perfect') this.hitSound.perfect(this.opts.autoMode ? now : null); // Perfect 반짝 (Day 62 보완 2)
    if (note) this.spark(note.key, now);
    if (note?.laser) this.lasers.push({ key: note.key, at: now }); // 레이저 (Day 43): Miss만 빼고 맞히면 발사
  }

  // 키를 뗌 (롱노트 판정, Day 8)
  release(k, now) {
    this.judge.release(this.notes, k, now);
    this.spark(k, now); // 롱노트 끝을 Perfect·Great로 뗐으면 빛 조각
  }

  // 빛 조각 (Day 67): 방금(now) 나온 판정이 Perfect·Great면 그 키 판정선에서 튐. 틱·다시 잡기는 판정 글자가 새로 안 생겨 안 튐
  spark(key, now) {
    const l = this.judge.last;
    if (!l || l.at !== now || (l.name !== 'Perfect' && l.name !== 'Great')) return;
    this.sparks.push({ key, at: now, big: l.name === 'Perfect', seed: (Math.random() * 1e9) | 0 });
  }

  // 이 키의 롱노트를 지금 누르고 있는지
  isHolding(k) {
    return this.notes.some((n) => n.type === 'long' && n.key === k && n.hold === 'holding');
  }

  // 메트로놈 (Day 11): 0박부터 마지막 노트까지 박자마다 클릭. 0.2초 앞까지 오디오에 미리 예약해 프레임 지연에 흔들리지 않게
  scheduleClicks(now) {
    const soundNow = now + this.clock.latencyMs; // 소리 지연 보정 (Day 17): 소리는 이만큼 먼저 예약해야 제때 들림
    const m = this.config.metronome;
    const c = this.chart;
    for (;;) {
      const t = this.startAt + c.beatMs(this.nextClick); // BPM 바뀌는 곡도 박자선에 맞게 (Day 30)
      if (t > this.startAt + c.end || t > soundNow + 200) break;
      const at = this.clock.toAudioTime(t + this.config.audioOffsetMs);
      if (at !== null && t >= soundNow - 20) {
        const accent = this.nextClick % m.beatsPerBar === 0;
        this.audio.beep(accent ? m.accentFreq : m.freq, m.durationSec, at, m.volume);
      }
      this.nextClick++;
    }
  }

  // 매 프레임: 노트 만들기·자동 플레이·판정·지우기
  // onAutoPress(k): 자동 플레이가 누른 키 (화면에서 키 불빛 켜기용)
  update(now, onAutoPress) {
    const { config } = this;
    if (this.demoOn && this.layout) {
      for (const n of this.demo.update(now, this.opts.travelMs + 300, this.layout.keys.length)) {
        this.notes.push(n);
        // 노트가 판정선에 닿는 순간 소리 (타이밍 느낌 확인용)
        const at = this.clock.toAudioTime(n.time + config.audioOffsetMs);
        if (config.demo.hitSound && at !== null) this.audio.beep(660, 0.05, at, 0.12);
      }
    }
    // 자동 플레이: 노트 시각에 맞춰 대신 누름 (판정은 노트 시각 그대로 → 늦음 0ms)
    if (this.opts.autoMode && this.status === 'playing') {
      this.bot.update(this.notes, now, (n) => this.hitSound.at(n.time), (n) => {
        onAutoPress(n.key);
        this.press(n.key, n.time);
      }, (n) => {
        // 롱노트 끝점에 정확히 뗌
        this.release(n.key, n.endTime);
      }, now + this.clock.latencyMs); // 타격음 예약은 소리 지연 보정만큼 먼저 (Day 17)
    }
    if (this.status === 'playing' && this.chart.metronome) this.scheduleClicks(now);
    // 판정 범위를 지난 노트는 Miss, 롱노트 틱·끝 판정 (틱 성공 때마다 판정선 번쩍임)
    this.judge.update(this.notes, now, (n, at) => this.flashes.push({ key: n.key, at, soft: true }));
    // 채보 끝: 마지막 노트가 지나고 1초 뒤
    if (this.status === 'playing' && now > this.startAt + this.chart.end + 1000) this.status = 'done';
    // 맞힌 노트는 바로 지우고, 놓친 노트는 판정선을 지나 notePassMs 동안 흐려지다 지움
    // 롱노트: 성공하면 바로 지우고, 실패하면 끝부분이 판정선을 지나 notePassMs 뒤에 지움
    this.notes = this.notes.filter((n) => {
      if (n.type === 'long') return n.hold !== 'done' && !(n.hold === 'broken' && n.endTime + config.notePassMs <= now);
      return !n.judged || ((n.judged === 'Miss' || n.judged === 'pass') && n.time + config.notePassMs > now); // pass = 안 밟고 지나간 함정 (Day 41)
    });
    this.flashes = this.flashes.filter((f) => now - f.at < config.hitFlashMs);
    this.sparks = this.sparks.filter((f) => now - f.at < config.sparks.ms);
    this.lasers = this.lasers.filter((l) => now - l.at < config.laser.ms);
  }
}
