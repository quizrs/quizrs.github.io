# quizrs

Make a multiple-choice quiz, play it, and share it as a link.

**Use it: https://quizrs.github.io**

- Write questions in a form or as plain text
- Play with instant feedback, optional notes and a score with a review
- Share the whole quiz in a link, with a warning when the link gets long
- Save and open quizzes as JSON
- Keyboard play: press A to H or 1 to 8 to answer

Nothing is uploaded. Your draft is saved in your browser. A shared quiz lives in the part of the link after `#`, which browsers don't send to the server.

## Text format

```
# Quiz title

What is the chemical symbol for gold?
- Ag
* Au
- Gd
> Au is short for aurum.
```

`*` marks the right answer and `>` adds an optional note. Leave a blank line between questions. If a question starts with one of the marks, put `\` before it.

## Limits

- **Answers are not secret.** Anyone who inspects the link or JSON can read them, so don't use this for graded tests.
- Scores are not saved or sent to the quiz author.
- One right answer per question, 2 to 8 answers, up to 200 questions, text only.
- Some apps cut off links over about 2,000 characters. Share the JSON file for longer quizzes.

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

`core.js` holds the format, validation, link and scoring code.

## License

MIT
