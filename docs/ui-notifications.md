# Playground notifications

The old notistack renderer depends on goober and clsx, independently of MUI and Emotion. We replaced it to give errors an assertive announcement, keep routine progress polite, and use the same UI tokens without a second runtime style engine. The client provider lives under the viewer key so a session change discards pending messages.

Callers enqueue a message with an optional stable key. The provider replaces matching keys, retains up to four notices and evicts transient messages first. Persistent worker progress closes on completion, cancellation or unmount. Hover and focus pause dismissal. The retry action and the close button remain separate. Verify with the provider tests, the two progress hooks, consent withdrawal and real Python navigation.
