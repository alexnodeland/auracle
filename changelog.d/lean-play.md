### Changed: the instrument opens sooner, because its code is sent without its comments

- **A first visit downloads about 1.7 MB where it took 2.3.** Auracle's code is
  sent to your browser as it is written, and more than half of it was notes for
  the people who work on it. The site now sends the code alone. Over a
  1.6 Mbit/s connection with a 150 ms round trip, the first sound is ready
  almost three seconds sooner, after 13.2 s where it took 16.0, on our stand-in
  for a 2018 MacBook Air, and 3.4 s sooner in WebKit, Safari's engine. Over
  10 Mbit/s it is about half a second sooner in both. The notes are where they
  were, in the source, and the top of the page and of `main.js` says where that
  is.
