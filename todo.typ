#set page(height: auto, width: auto, margin: 50pt, fill: black)
#set text(fill: white)

#let checkbox(checked: false) = box(
  width: 0.8em,
  height: 0.8em,
  stroke: 0.75pt + white,
  radius: 1.5pt,
  baseline: 15%,
  if checked {
    place(center + horizon, text(size: 0.7em)[✓])
  }
)

#let tasks = (
  ("Strat game engine rewrite", false),
  ("Typst wallpaper maanger project", false),
  ("Todo list adblocker project", false),
  ("Paradigm Shift YT video", false),
  ("Plan BCI home lab", false),
  ("Perfect day substack article", false),
)

= TODO:
#linebreak()
#for (task, status) in tasks [
  #checkbox(checked: status) #task
  #linebreak()
]