export type ChannelKind = 'disc' | 'game' | 'camera' | 'empty'

export type Channel = {
  id: string
  title: string
  subtitle?: string
  kind: ChannelKind
  accent: string
  genre?: string
  year?: string
  players?: string
  description?: string
  notes?: string[]
  tags?: string[]
}

/** メニューはレスポンシブに自動整列。先頭はDisc Channel、以降は作品モック */
export const pages: Channel[][] = [
  [
    {
      id: 'disc',
      title: 'Disc Channel',
      kind: 'disc',
      accent: '#39b5ec',
      description: 'Please insert a disc.',
    },
    {
      id: 'game-01',
      title: 'STARLIGHT RUN',
      subtitle: 'Mock Title 01',
      kind: 'game',
      accent: '#39ff14',
      genre: 'Action / Platformer',
      year: '20XX',
      players: '1 Player',
      description: '夜空の島を駆け抜けるアクションゲームのモックチャンネルです。',
      notes: [
        'ここに作品のスクリーンショットやプレイ動画、ビルドへのリンクを配置できます。',
        '現在はレイアウト確認用のモックデータが表示されています。',
      ],
      tags: ['Action', '3D', 'Mock'],
    },
    {
      id: 'game-02',
      title: 'PAPER GARDEN',
      subtitle: 'Mock Title 02',
      kind: 'game',
      accent: '#ff10f0',
      genre: 'Puzzle / Adventure',
      year: '20XX',
      players: '1 Player',
      description: '折り紙の世界をめぐるパズルアドベンチャーのモックチャンネルです。',
      notes: [
        '作品決定後にタイトル・サムネイル・詳細テキストを差し替えて使用します。',
        'Wiiチャンネル風のバナーと起動画面をそのまま流用できます。',
      ],
      tags: ['Puzzle', 'Craft', 'Mock'],
    },
    {
      id: 'game-03',
      title: 'DEEP WAVE',
      subtitle: 'Mock Title 03',
      kind: 'game',
      accent: '#00f0ff',
      genre: 'Exploration',
      year: '20XX',
      players: '1 Player',
      description: '静かな海を漂う探索ゲームのモックチャンネルです。',
      notes: [
        'バナー内の波アニメーションや泡の演出も作品に合わせて差し替え可能です。',
      ],
      tags: ['Ocean', 'Ambient', 'Mock'],
    },
    {
      id: 'game-04',
      title: 'VERDANT QUEST',
      subtitle: 'Mock Title 04',
      kind: 'game',
      accent: '#ffff33',
      genre: 'RPG / Strategy',
      year: '20XX',
      players: '1-2 Players',
      description: '緑の地図を旅するストラテジーRPGのモックチャンネルです。',
      notes: [
        'ニュースチャンネル風の深いグリーンとドットマップを基調にしたバナーです。',
      ],
      tags: ['RPG', 'Map', 'Mock'],
    },
    {
      id: 'game-05',
      title: 'CRIMSON ARCADE',
      subtitle: 'Mock Title 05',
      kind: 'game',
      accent: '#ff073a',
      genre: 'Arcade / Shooter',
      year: '20XX',
      players: '1-4 Players',
      description: 'ハイテンポなアーケードアクションのモックチャンネルです。',
      notes: [
        '外部のプレイページ（itch.io / WebGL / Steam 等）へ遷移させるボタンも追加できます。',
      ],
      tags: ['Arcade', 'Fast', 'Mock'],
    },
    {
      id: 'game-06',
      title: 'SKY SHOP',
      subtitle: 'Mock Title 06',
      kind: 'game',
      accent: '#7df9ff',
      genre: 'Simulation',
      year: '20XX',
      players: '1 Player',
      description: 'さわやかな白と水色のシミュレーションゲームのモックチャンネルです。',
      notes: [
        'Wiiショッピングチャンネル風のクリーンなバナーデザインを採用しています。',
      ],
      tags: ['Sim', 'Clean', 'Mock'],
    },
    {
      id: 'game-07',
      title: 'MONO BLOCKS',
      subtitle: 'Mock Title 07',
      kind: 'game',
      accent: '#bc13fe',
      genre: 'Minimal Puzzle',
      year: '20XX',
      players: '1 Player',
      description: 'シンプルな図形で遊ぶミニマルパズルのモックチャンネルです。',
      notes: [
        '白い背景にエンブレムが映える、落ち着いたチャンネル枠のサンプルです。',
      ],
      tags: ['Minimal', 'Puzzle', 'Mock'],
    },
    {
      id: 'camera',
      title: 'Camera Channel',
      subtitle: 'Finger Pointer',
      kind: 'camera',
      accent: '#ff5e00',
      genre: 'System',
      players: '1-3 Players',
      description: 'Use the webcam for Wii-style finger pointers. Start enables hand tracking on the menu.',
      notes: [
        'Mouse stays Player 1. Up to two hands become Player 2 (red) and Player 3 (green).',
        'Pinch thumb and index finger to click.',
      ],
      tags: ['Camera', 'Pointer', 'System'],
    },
    { id: 'e2', title: '', kind: 'empty', accent: '' },
    { id: 'e3', title: '', kind: 'empty', accent: '' },
    { id: 'e4', title: '', kind: 'empty', accent: '' },
  ],
  [
    {
      id: 'game-08',
      title: 'SUNNY DROP',
      subtitle: 'Mock Title 08',
      kind: 'game',
      accent: '#fe019a',
      genre: 'Casual',
      year: '20XX',
      players: '1-2 Players',
      description: 'あたたかい光の演出をテーマにしたカジュアルゲームのモックです。',
      notes: ['2ページ目以降の追加作品スロットとして利用できます。'],
      tags: ['Casual', 'Light', 'Mock'],
    },
    {
      id: 'game-09',
      title: 'NIGHT METRO',
      subtitle: 'Mock Title 09',
      kind: 'game',
      accent: '#ccff00',
      genre: 'Adventure',
      year: '20XX',
      players: '1 Player',
      description: '夜の都市を歩く雰囲気重視のアドベンチャーのモックです。',
      notes: ['2ページ目以降の追加作品スロットとして利用できます。'],
      tags: ['City', 'Story', 'Mock'],
    },
    {
      id: 'game-10',
      title: 'NEKO ROOM',
      subtitle: 'Mock Title 10',
      kind: 'game',
      accent: '#00ff9f',
      genre: 'Toy / Sandbox',
      year: '20XX',
      players: '1 Player',
      description: 'ねこと遊ぶ小さなサンドボックス作品のモックです。',
      notes: ['2ページ目以降の追加作品スロットとして利用できます。'],
      tags: ['Toy', 'Cute', 'Mock'],
    },
    { id: 'e5', title: '', kind: 'empty', accent: '' },
    { id: 'e6', title: '', kind: 'empty', accent: '' },
    { id: 'e7', title: '', kind: 'empty', accent: '' },
    { id: 'e8', title: '', kind: 'empty', accent: '' },
    { id: 'e9', title: '', kind: 'empty', accent: '' },
    { id: 'e10', title: '', kind: 'empty', accent: '' },
    { id: 'e11', title: '', kind: 'empty', accent: '' },
    { id: 'e12', title: '', kind: 'empty', accent: '' },
    { id: 'e13', title: '', kind: 'empty', accent: '' },
  ],
]
