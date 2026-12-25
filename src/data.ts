export type ChannelKind = 'disc' | 'game' | 'camera' | 'style' | 'empty'

export type Channel = {
  id: string
  title: string
  subtitle?: string
  kind: ChannelKind
  accent: string
  photo?: { alt: string; focus?: string; featured?: boolean; lightInk?: boolean }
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
      title: 'Last Light',
      kind: 'game',
      accent: '#39ff14',
      genre: 'Twilight',
      photo: { focus: '68% 50%', featured: true, alt: '赤いジャケットをなびかせ、夕暮れの空を背に走る人。' },
    },
    {
      id: 'game-02',
      title: 'In Bloom',
      kind: 'game',
      accent: '#ff10f0',
      genre: 'Botanical',
      photo: { focus: '59% 50%', alt: '青空に透ける、薄くひだの寄った赤いポピーの花びら。' },
    },
    {
      id: 'game-03',
      title: 'Blue Hour',
      kind: 'game',
      accent: '#00f0ff',
      genre: 'Coast',
      photo: { focus: '47% 51%', featured: true, alt: '白いしぶきを巻き上げながら崩れる、青緑の波。' },
    },
    {
      id: 'game-04',
      title: 'Canopy',
      kind: 'game',
      accent: '#ffff33',
      genre: 'Landscape',
      photo: { focus: '49% 48%', alt: '朝の光を浴びる丘に、一本の大きな木が影を落とす。' },
    },
    {
      id: 'game-05',
      title: 'Pit Lane',
      kind: 'game',
      accent: '#ff073a',
      genre: 'Automotive',
      photo: { focus: '4% 51%', lightInk: true, alt: '流れる背景を横切る赤いクーペ。' },
    },
    {
      id: 'game-06',
      title: 'Updraft',
      kind: 'game',
      accent: '#7df9ff',
      genre: 'Travel',
      photo: { focus: '49% 42%', featured: true, alt: '朝もやの山々の上を漂う、赤、黄、青の気球。' },
    },
    {
      id: 'game-07',
      title: 'Switchback',
      kind: 'game',
      accent: '#bc13fe',
      genre: 'Architecture',
      photo: { focus: '57% 50%', alt: '青空を切り取るコンクリートの外階段と、斜めに伸びる影。' },
    },
    {
      id: 'camera',
      title: 'Camera Channel',
      subtitle: 'Finger Pointer',
      kind: 'camera',
      accent: '#ff5e00',
      genre: 'System',
      photo: { focus: '50% 50%', alt: 'マットなグレーの台に置かれた、アンバーとシアンの光を映すシルバーのカメラレンズ。' },
      players: '1-3 Players',
      description: 'Use the webcam for Wii-style finger pointers. Start enables hand tracking on the menu.',
      notes: [
        'Mouse stays Player 1. Up to two hands become Player 2 (red) and Player 3 (green).',
        'Pinch thumb and index finger to click.',
      ],
      tags: ['Camera', 'Pointer', 'System'],
    },
    {
      id: 'classic',
      title: 'Wii Classic',
      kind: 'style',
      accent: '#39b5ec',
      genre: 'System',
      photo: { focus: '56% 52%', alt: '白いスタジオに置かれた、淡い水色のスリット光を宿す光沢のある白いオブジェ。' },
      description: 'Switch between Flat and Wii Classic styles.',
    },
    { id: 'e3', title: '', kind: 'empty', accent: '' },
    { id: 'e4', title: '', kind: 'empty', accent: '' },
  ],
  [
    {
      id: 'game-08',
      title: 'Citrus',
      kind: 'game',
      accent: '#fe019a',
      genre: 'Still Life',
      photo: { focus: '51% 50%', alt: '水面を跳ね上げるブラッドオレンジの断面。' },
    },
    {
      id: 'game-09',
      title: 'Night Line',
      kind: 'game',
      accent: '#ccff00',
      genre: 'City',
      photo: { focus: '42% 54%', lightInk: true, alt: '雨のホームに映り込む、夜の電車のヘッドライト。' },
    },
    {
      id: 'game-10',
      title: 'Sunday',
      kind: 'game',
      accent: '#00ff9f',
      genre: 'Portrait',
      photo: { focus: '46% 58%', featured: true, alt: '光の差す窓辺で、テーブル越しにこちらを見つめる白黒の猫。' },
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
