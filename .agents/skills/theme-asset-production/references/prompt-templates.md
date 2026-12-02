# Prompt & Rescue Script Reference — `theme-asset-production`

## 1. Base Scene (`16:9` Architectural DSLR)
```text
Generate a 16:9 horizontal real-world architectural photograph shot on a Canon EOS R5 with a 35mm f/4 lens, natural ambient lighting and crisp physical textures (authentic aged wood grain, real plastered/painted walls, natural glass reflections, realistic stone or deck patina).
Scene: An EMPTY [THEME SETTING DESCRIPTION — atmospheric lighting, clear architectural framing, ZERO loose props cluttering the foreground, ZERO people, ZERO text or watermarks].
Style requirements: 100% authentic DSLR photography only — ZERO CGI, ZERO 3D render plastic gloss, ZERO 2D illustration or cartoon outlines.
```

## 2. Studio `4×4` Prop Contact Sheet (`#888C94` Neutral Mid-Gray)
```text
Generate a single square 1:1 studio photography contact sheet arranged in a strict 4-row by 4-column (4x4) uniform invisible grid of 16 real-world isolated physical objects photographed with a Canon EOS R5 85mm f/8 DSLR lens in flat, even softbox lighting on a completely seamless, flat neutral mid-gray (`#888C94`) studio sweep backdrop.

CRITICAL VISUAL RULES:
- Authentic real-world DSLR studio photography ONLY: natural wood grain, brushed brass/steel patina, woven fabric creases, real glass reflections. ZERO CGI, ZERO 3D toy plastic gloss, ZERO cartoon or illustrated outlines, ZERO glow halos.
- Seamless flat `#888C94` mid-gray background ONLY — NO cast floor shadows, NO vignettes, NO grid lines, NO borders, NO text, NO numbers, NO labels anywhere.
- Each object must stay cleanly centered inside its own 1/4th grid quadrant with generous `#888C94` gray padding around all sides. Open handles, loops, cages, glass, and wheel spokes must cleanly show `#888C94` gray inside openings.

Exact 16 objects (Row 1 left->right: 1-4, Row 2: 5-8, Row 3: 9-12, Row 4: 13-16):
[1..16 numbered descriptions — pad trailing unused cells as: "COMPLETELY EMPTY plain flat `#888C94` mid-gray studio background"]
```

## 3. Studio `4×4` Character Portrait Addition (Crew Themes)
Add whenever entries represent human or animal crew members:
```text
For human or animal crew slots, shoot real-world editorial DSLR studio portraits (full-body or three-quarter standing pose centered cleanly inside the quadrant against `#888C94`) showing natural skin pores, facial expression, fabric folds, and weathered gear — ZERO 3D game-character models or stylized illustrations.
```

## 4. Thin-Wire & Glowing Neon Rescue Snippet (`tools/pipeline`)
Use only on individual cells where `alpha_matting_erode_size=8` erodes thin wires/meshes or bright glass tubes:
```python
from collections import deque
from PIL import Image
from overbid_pipeline.process_assets import remove_background, crop_alpha_bounds

def rescue_thin_wire_cell(cell: Image.Image) -> Image.Image:
    base = remove_background(cell, use_rembg=True, alpha_matting=False)
    rgba = cell.convert("RGBA")
    src, dst = rgba.load(), base.load()
    w, h = rgba.size
    corners = [src[2, 2][:3], src[w - 3, 2][:3], src[2, h - 3][:3], src[w - 3, h - 3][:3]]
    bg_r, bg_g, bg_b = (sum(c[i] for c in corners) / 4 for i in range(3))
    for y in range(h):
        for x in range(w):
            r, g, b, _ = src[x, y]
            dist = ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5
            if dist > 26:
                wire_a = min(255, int((dist - 18) * 10))
                if wire_a > dst[x, y][3]:
                    dst[x, y] = (r, g, b, wire_a)
    return crop_alpha_bounds(base)
```

For bright neon tubes with isolated mount-screw dots (`< 25px`): filter on luminance/warmth (`lum > 172 or (lum > 152 and (r - b) > 18)`) and zero any connected component with `< 25` non-transparent pixels via BFS before `crop_alpha_bounds`.
