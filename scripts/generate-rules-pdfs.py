import os
import subprocess
import tempfile
from pathlib import Path

PROJECT_DIR = Path(r"D:\AI Agents\Codex\Hnefatafl\v6")
OUT_DIR = PROJECT_DIR / "public" / "assets"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

BOARD_SVG = """
<svg viewBox="0 0 220 220" width="168" height="168" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto;">
  <rect x="0" y="0" width="220" height="220" rx="4" fill="#210b12" stroke="#b88c42" stroke-width="2"/>
  <g stroke="#5c3d2e" stroke-width="0.7" fill="#e9dcc4">
    <!-- 11x11 grid -->
    {cells}
  </g>
  {pieces}
</svg>
"""

def build_board_svg():
    # Standard 11x11 Copenhagen Hnefatafl opening
    corners = {(0,0),(0,10),(10,0),(10,10)}
    throne = (5,5)
    raiders = {
        (0,3),(0,4),(0,5),(0,6),(0,7),(1,5),
        (10,3),(10,4),(10,5),(10,6),(10,7),(9,5),
        (3,0),(4,0),(5,0),(6,0),(7,0),(5,1),
        (3,10),(4,10),(5,10),(6,10),(7,10),(5,9),
    }
    guards = {
        (3,5),(4,4),(4,5),(4,6),(5,3),(5,4),(5,6),(5,7),(6,4),(6,5),(6,6),(7,5)
    }
    cells = []
    pieces = []
    step = 18
    off = 11
    for r in range(11):
        for c in range(11):
            x = off + c * step
            y = off + r * step
            fill = "#e6d8be"
            if (r, c) in corners:
                fill = "#b88c42"
            elif (r, c) == throne:
                fill = "#8c303c"
            elif abs(r - 5) + abs(c - 5) <= 2:
                fill = "#d6c3a1"
            cells.append(f'<rect x="{x}" y="{y}" width="{step}" height="{step}" fill="{fill}"/>')
            cx = x + step / 2
            cy = y + step / 2
            if (r, c) in raiders:
                pieces.append(f'<circle cx="{cx}" cy="{cy}" r="6.2" fill="#4f1722" stroke="#d8b26a" stroke-width="1"/>')
            elif (r, c) in guards:
                pieces.append(f'<circle cx="{cx}" cy="{cy}" r="6.2" fill="#f4ebd8" stroke="#3a231c" stroke-width="1.2"/>')
            elif (r, c) == throne:
                pieces.append(f'<circle cx="{cx}" cy="{cy}" r="6.8" fill="#e5b869" stroke="#240912" stroke-width="1.4"/>')
                pieces.append(f'<path d="M{cx-3} {cy+2} L{cx-3} {cy-2} L{cx-1} {cy} L{cx} {cy-3} L{cx+1} {cy} L{cx+3} {cy-2} L{cx+3} {cy+2} Z" fill="#240912"/>')
    return BOARD_SVG.format(cells="\n".join(cells), pieces="\n".join(pieces))

COMMON_CSS = """
@page {
  size: A4;
  margin: 14mm 15mm 15mm 15mm;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: Georgia, "Times New Roman", serif;
  color: #1f1214;
  background: #faf5eb;
  font-size: 10.3pt;
  line-height: 1.5;
}
.hero {
  background: linear-gradient(135deg, #240912 0%, #3a111f 55%, #19060c 100%);
  color: #f5ebd8;
  padding: 20px 24px 18px;
  border-radius: 6px;
  border: 1.5px solid #c89a4b;
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
.hero-kicker {
  font-size: 8.5pt;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #e5b869;
  margin: 0 0 6px;
}
.hero h1 {
  margin: 0 0 6px;
  font-size: 21pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff6e4;
}
.hero p {
  margin: 0;
  font-size: 9.8pt;
  color: #e2d4be;
  max-width: 390px;
}
.hero-board {
  flex: none;
  text-align: center;
}
.hero-board small {
  display: block;
  margin-top: 5px;
  font-size: 7.8pt;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #d8b26a;
}
h2 {
  font-size: 12.2pt;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #3a111f;
  border-bottom: 1.5px solid #c89a4b;
  padding-bottom: 4px;
  margin: 15px 0 8px;
  page-break-after: avoid;
}
.section {
  margin-bottom: 10px;
  page-break-inside: avoid;
}
p { margin: 0 0 7px; }
ul, ol {
  margin: 4px 0 8px;
  padding-left: 18px;
}
li { margin-bottom: 4px; }
.callout {
  background: #f1e6d2;
  border-left: 3.5px solid #8f2232;
  padding: 8px 12px;
  border-radius: 0 4px 4px 0;
  margin: 8px 0;
  font-size: 9.6pt;
}
.callout b { color: #5c121f; }
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 8px 0;
}
.card {
  background: #f4ecdc;
  border: 1px solid #cbb690;
  border-radius: 4px;
  padding: 10px 12px;
}
.card h3 {
  margin: 0 0 5px;
  font-size: 10.2pt;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #3a111f;
}
.footer-note {
  margin-top: 14px;
  padding-top: 8px;
  border-top: 1px solid #cbb690;
  font-size: 8.5pt;
  color: #6b564a;
  display: flex;
  justify-content: space-between;
}
"""

RU_CONTENT = f"""
<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8"/>
<title>Хнефатафл — Полные копенгагенские правила (11×11)</title>
<style>{COMMON_CSS}</style>
</head>
<body>
  <div class="hero">
    <div>
      <p class="hero-kicker">Копенгагенский турнирный кодекс · 11×11</p>
      <h1>Хнефатафл</h1>
      <p>Расширенное руководство по скандинавской тактической игре викингов: расстановка, все виды захватов, стена щитов, крепости на краю, пленение конунга и турнирные правила.</p>
    </div>
    <div class="hero-board">
      {build_board_svg()}
      <small>Стартовая позиция 11×11</small>
    </div>
  </div>

  <div class="section">
    <h2>1. Поле, стороны и цель игры</h2>
    <p>Партия ведётся на доске <b>11×11 клеток</b> (столбцы A–K, ряды 1–11). В отличие от шахмат, силы сторон асимметричны:</p>
    <div class="two-col">
      <div class="card">
        <h3>Нападающие (24 воина)</h3>
        <p>Располагаются четырьмя отрядами по 6 фишек вдоль краёв доски. <b>Нападающие всегда ходят первыми.</b></p>
        <p><b>Цель:</b> пленить конунга, полностью окружить всех защитников или лишить их любых ходов.</p>
      </div>
      <div class="card">
        <h3>Защитники (12 воинов + Конунг)</h3>
        <p>Располагаются ромбом в центре доски вокруг короля, стоящего на центральном <b>троне (F6)</b>.</p>
        <p><b>Цель:</b> провести конунга в любое из четырёх угловых убежищ (A1, K1, A11, K11) или построить неприступную крепость на краю.</p>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>2. Ход фигур и особые клетки</h2>
    <ul>
      <li><b>Движение:</b> все фишки — нападающие, защитники и сам конунг — ходят строго по горизонтали или вертикали на любое число свободных клеток (как шахматная ладья).</li>
      <li><b>Запрет перепрыгивания:</b> нельзя перепрыгивать через свои или вражеские фишки, а также вставать на занятую клетку.</li>
      <li><b>Трон (F6):</b> останавливаться на троне может только конунг. Обычные воины обеих сторон <b>имеют право проходить сквозь пустой трон</b>, но не завершать на нём ход.</li>
      <li><b>Угловые убежища (A1, K1, A11, K11):</b> входить на угловые клетки и останавливаться на них может только конунг.</li>
    </ul>
  </div>

  <div class="section">
    <h2>3. Обычный захват (правило «наковальни»)</h2>
    <ul>
      <li>Обычный воин снимается с поля, если противник своим ходом <b>зажимает его с двух противоположных сторон</b> по вертикали или горизонтали (схема «враг — жертва — враг»).</li>
      <li>Одним ходом можно захватить сразу <b>две или три</b> вражеские фишки, если ход одновременно замыкает несколько тисков.</li>
      <li><b>Добровольный вход безопасен:</b> если воин сам шагает на клетку между двумя врагами, он <b>не погибает</b>.</li>
      <li><b>Враждебные клетки:</b> пустой трон и все четыре угловые клетки враждебны обеим сторонам — они заменяют вторую атакующую фишку при захвате обычного воина.</li>
    </ul>
    <div class="callout">
      <b>Важно о троне:</b> если на троне в данный момент стоит конунг, трон помогает захватывать только защитникам (вместе с королём), но <b>перестаёт быть враждебным для защитников</b> со стороны нападающих.
    </div>
  </div>

  <div class="section">
    <h2>4. Стена щитов (Shieldwall)</h2>
    <p>Особый приём копенгагенских правил, позволяющий снять сразу целый строй воинов у края доски:</p>
    <ul>
      <li>Если группа из <b>двух и более вражеских воинов</b> стоит непрерывным рядом вплотную к краю доски, её можно уничтожить разом.</li>
      <li>Для этого необходимо запереть строй <b>с обоих флангов вдоль края</b> (фишкой противника или угловой клеткой) и одновременно занять <b>все клетки спереди</b> напротив каждого воина в группе.</li>
      <li>Захват происходит в момент, когда последний ход замыкает окружение строя.</li>
      <li><b>Король в стене щитов неуязвим:</b> если в таком ряду стоит конунг, он остаётся на доске, а все воины рядом с ним снимаются.</li>
    </ul>
  </div>

  <div class="section">
    <h2>5. Пленение конунга</h2>
    <ul>
      <li>Конунга нельзя взять обычным захватом с двух сторон. Чтобы пленить его, нападающие должны окружить его <b>со всех четырёх ортогональных сторон</b> (сверху, снизу, слева и справа).</li>
      <li><b>У пустого трона:</b> если конунг стоит на клетке, примыкающей к пустому трону, достаточно окружить его с <b>трёх сторон</b> — четвёртой стороной выступает пустой трон.</li>
      <li><b>У края доски:</b> край поля <b>не помогает</b> пленить конунга (в копенгагенских правилах короля нельзя зажать у борта тремя фишками — нужны либо все 4 стороны, либо полная блокада).</li>
    </ul>
  </div>

  <div class="section">
    <h2>6. Дополнительные условия победы и ничьей</h2>
    <div class="two-col">
      <div class="card">
        <h3>Победа защитников</h3>
        <ul>
          <li><b>Прорыв конунга:</b> король достиг любой угловой клетки.</li>
          <li><b>Крепость у края (Exit Fort):</b> король касается края доски, имеет хотя бы один свободный ход, а защитники замкнули вокруг него неприступное кольцо, которое нападающие не способны прорвать.</li>
          <li><b>Блокада:</b> у нападающих не осталось ни одного допустимого хода.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Победа нападающих и ничья</h3>
        <ul>
          <li><b>Пленение короля:</b> окружение конунга с 4 сторон (или с 3 у трона).</li>
          <li><b>Полная осада (Encirclement):</b> все оставшиеся защитники полностью отрезаны замкнутым кольцом нападающих от краёв доски.</li>
          <li><b>Блокада:</b> у защитников не осталось допустимых ходов.</li>
          <li><b>Ничья (повторение):</b> одна и та же позиция с тем же очередным игроком повторилась <b>трижды</b> без взятий.</li>
        </ul>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>7. Тактические советы новичкам</h2>
    <ul>
      <li><b>За нападающих:</b> не бросайтесь в центр в одиночку — сначала перекройте диагональные «сторожевые» подступы к углам и постепенно сужайте кольцо осады.</li>
      <li><b>За защитников:</b> старайтесь открыть королю сразу два направления к разным углам («вилка») — нападающие не смогут одновременно закрыть оба выхода.</li>
      <li><b>Следите за стеной щитов:</b> не выстраивайте защитников вплотную к краю без прикрытия флангов, иначе один ход соперника снимет весь ряд.</li>
    </ul>
  </div>

  <div class="footer-note">
    <span>Хнефатафл · Копенгагенский кодекс 11×11</span>
    <span>Полная редакция правил (RU)</span>
  </div>
</body>
</html>
"""

EN_CONTENT = f"""
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Hnefatafl — Complete Copenhagen Rules (11×11)</title>
<style>{COMMON_CSS}</style>
</head>
<body>
  <div class="hero">
    <div>
      <p class="hero-kicker">Copenhagen Tournament Codex · 11×11</p>
      <h1>Hnefatafl</h1>
      <p>Extended rulebook for the ancient Norse board game: setup, custodian captures, shieldwall tactics, edge exit forts, capturing the King, encirclement, and draw rules.</p>
    </div>
    <div class="hero-board">
      {build_board_svg()}
      <small>Starting Position 11×11</small>
    </div>
  </div>

  <div class="section">
    <h2>1. Board, Sides &amp; Objective</h2>
    <p>Hnefatafl is played on an <b>11×11 grid</b> (files A–K, ranks 1–11). Unlike chess, the two sides are asymmetric in both numbers and objectives:</p>
    <div class="two-col">
      <div class="card">
        <h3>Attackers (24 Raiders)</h3>
        <p>Deployed in four groups of 6 along the edges of the board. <b>Attackers always move first.</b></p>
        <p><b>Goal:</b> Capture the King, completely encircle all defenders, or leave the defenders with no legal moves.</p>
      </div>
      <div class="card">
        <h3>Defenders (12 Guards + King)</h3>
        <p>Deployed in a diamond around the King, who begins on the central <b>Throne (F6)</b>.</p>
        <p><b>Goal:</b> Escort the King to any of the four corner refuges (A1, K1, A11, K11) or form an unbreakable edge fort.</p>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>2. Movement &amp; Restricted Squares</h2>
    <ul>
      <li><b>Orthogonal movement:</b> All pieces — attackers, defenders, and the King — move any number of vacant squares horizontally or vertically (like a chess rook).</li>
      <li><b>No jumping:</b> Pieces may never jump over friendly or enemy pieces, nor land on an occupied square.</li>
      <li><b>The Throne (F6):</b> Only the King may rest on the throne. Regular warriors of either side <b>may pass through an empty throne</b>, but cannot stop on it.</li>
      <li><b>Corner Refuges (A1, K1, A11, K11):</b> Only the King may enter and occupy the four corner squares.</li>
    </ul>
  </div>

  <div class="section">
    <h2>3. Custodian Capture</h2>
    <ul>
      <li>A regular warrior is captured and removed when an opponent moves to <b>sandwich it on two opposite orthogonal sides</b> (enemy – victim – enemy).</li>
      <li>A single move may capture <b>two or three</b> enemy pieces simultaneously if it completes multiple sandwiches at once.</li>
      <li><b>Voluntary entry is safe:</b> Moving your own warrior between two enemy pieces does <b>not</b> cause it to be captured.</li>
      <li><b>Hostile squares:</b> An empty throne and all four corner refuges are hostile to both sides and act as the second capturing piece against regular warriors.</li>
    </ul>
    <div class="callout">
      <b>Throne exception:</b> While the King occupies the throne, the throne assists defenders in capturing attackers, but it is <b>not hostile to defenders</b>.
    </div>
  </div>

  <div class="section">
    <h2>4. Shieldwall Capture</h2>
    <p>A signature Copenhagen tactic that removes an entire row of warriors pinned against the board edge:</p>
    <ul>
      <li>A contiguous row of <b>two or more enemy warriors</b> standing along the board edge is captured all at once if both ends of the row along the edge are bracketed (by an attacker or a corner square) <b>and</b> every square directly in front of the row is occupied by the capturing side.</li>
      <li>The capture triggers on the move that closes the last open flank or front square.</li>
      <li><b>The King is immune to shieldwall capture:</b> If the King stands inside a captured shieldwall, the guards are removed while the King remains on the board.</li>
    </ul>
  </div>

  <div class="section">
    <h2>5. Capturing the King</h2>
    <ul>
      <li>The King cannot be taken by a normal two-sided sandwich. Attackers must surround the King on <b>all four orthogonal sides</b> (north, south, east, and west).</li>
      <li><b>Next to the empty Throne:</b> If the King stands orthogonally adjacent to the empty throne, surrounding him on the remaining <b>three sides</b> is sufficient — the empty throne counts as the fourth side.</li>
      <li><b>Board edge:</b> The edge of the board does <b>not</b> help capture the King in Copenhagen rules; the King cannot be captured with three attackers against the edge.</li>
    </ul>
  </div>

  <div class="section">
    <h2>6. Additional Victory &amp; Draw Conditions</h2>
    <div class="two-col">
      <div class="card">
        <h3>Defender Victory</h3>
        <ul>
          <li><b>King's Escape:</b> The King reaches any of the four corner refuges.</li>
          <li><b>Exit Fort:</b> The King touches the board edge with room to move, enclosed inside an unbreakable ring of defenders that attackers cannot breach.</li>
          <li><b>Blockade:</b> Attackers have no legal moves left.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Attacker Victory &amp; Draw</h3>
        <ul>
          <li><b>King Captured:</b> Surrounded on 4 sides (or 3 sides next to the empty throne).</li>
          <li><b>Encirclement:</b> Attackers form an unbroken ring completely cutting off all defenders from the board edges.</li>
          <li><b>Blockade:</b> Defenders have no legal moves left.</li>
          <li><b>Threefold Repetition (Draw):</b> The same position with the same side to move occurs <b>three times</b> without captures.</li>
        </ul>
      </div>
    </div>
  </div>

  <div class="section">
    <h2>7. Tactical Tips</h2>
    <ul>
      <li><b>As Attackers:</b> Avoid reckless solo dives into the center. Secure diagonal sentinel positions near the corners first and tighten the ring steadily.</li>
      <li><b>As Defenders:</b> Aim to open two simultaneous escape lanes toward different corners (a fork) so the raiders cannot seal both exits in time.</li>
      <li><b>Watch for Shieldwalls:</b> Never line up multiple warriors flush against the edge without guarding the flanks, or a single move can wipe out the entire line.</li>
    </ul>
  </div>

  <div class="footer-note">
    <span>Hnefatafl · Copenhagen Codex 11×11</span>
    <span>Complete Rules Edition (EN)</span>
  </div>
</body>
</html>
"""

def render_pdf(html_str: str, out_pdf: Path):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html_str)
        tmp_html = Path(f.name)
    try:
        cmd = [
            CHROME_PATH,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={out_pdf}",
            tmp_html.as_uri(),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, check=True)
        print(f"Generated {out_pdf} ({out_pdf.stat().st_size // 1024} KB)")
    finally:
        if tmp_html.exists():
            tmp_html.unlink()

if __name__ == "__main__":
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    render_pdf(RU_CONTENT, OUT_DIR / "hnefatafl-rules-ru.pdf")
    render_pdf(EN_CONTENT, OUT_DIR / "hnefatafl-rules-en.pdf")
