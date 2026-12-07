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
  ("1501 Project 5", false),
  ("AirBnB OA", true),
  ("Prep for Palantir technical interview", false),
  ("Study for Philosophy of Logic final exam", false),
  ("Study for 1501 final exam", false),
  ("Write reflection for CHIN 0085 Oral Histroy Interview", false),
  ("Complete CHIN 0085 CampusKnot questions", true),
  ("ENGCMP 0600 Proposal", true),
  ("ENGCMP 0600 Website", false),
  ("ENGCMP 0600 Usability Study", false),
  ("Respond to Sentry", true),
  ("Respond to Clair", true),
  ("Email AWS", false)
)

= TODO:
#linebreak()
#for (task, status) in tasks [
  #checkbox(checked: status) #task
  #linebreak()
]