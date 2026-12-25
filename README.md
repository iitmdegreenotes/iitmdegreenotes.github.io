# Degree Notes

Notes for IITM BS Degree courses in English and Hinglish, with everyday analogies, solved past questions and quick revision sheets.

**Read them here: https://iitmdegreenotes.github.io**

The button at the top of every page switches between English and Hinglish without losing your place.

| Course | Notes | Practice |
|---|---|---|
| Software Engineering | [Weeks 1-5 and 7-11](https://iitmdegreenotes.github.io/software-engineering/week-01-11.html) | [PYQ practice](https://iitmdegreenotes.github.io/software-engineering/practice.html) |
| Software Testing | [Weeks 1-4](https://iitmdegreenotes.github.io/software-testing/week-01-04.html), [Weeks 5-8](https://iitmdegreenotes.github.io/software-testing/week-05-08.html), [Weeks 9-12](https://iitmdegreenotes.github.io/software-testing/week-09-12.html) | [PYQ practice](https://iitmdegreenotes.github.io/software-testing/practice.html) |
| Deep Learning | [Weeks 1-4](https://iitmdegreenotes.github.io/deep-learning/week-01-04.html), [Weeks 5-8](https://iitmdegreenotes.github.io/deep-learning/week-05-08.html), [Weeks 9-12](https://iitmdegreenotes.github.io/deep-learning/week-09-12.html) | [PYQ practice](https://iitmdegreenotes.github.io/deep-learning/practice.html) |
| Strategies for Professional Growth | [Weeks 1-12](https://iitmdegreenotes.github.io/professional-growth/week-01-12.html) | [PYQ practice](https://iitmdegreenotes.github.io/professional-growth/practice.html) |

Still missing: Software Engineering weeks 6 and 12, and Part 1 of week 7 in Strategies for Professional Growth.

The practice questions are reworded from the papers of January 2025 onwards, with explained answers. You can do them week by week, from older to newer papers, or as one full paper in its real order.

## Editing the notes

The site is plain HTML. Edit a page, run `python tools/make_search.py` so that the search on the home page knows the new text, push to `main`, and GitHub Pages updates the site.

- One folder per course, one HTML file per group of weeks.
- `assets/notes.css` and `assets/notes.js` are shared by every page.
- The text you see in the HTML is the English. The Hinglish for the same element is in its `data-hi` attribute, so change both. Labels work the same way: `data-hi-alt`, `data-hi-aria-label`, `data-hi-placeholder`, `data-hi-title`.
- Inside `data-hi`, `{1}` stands for the first formula, code or input of the English text, and `<span 2>` for its second tag with attributes. Plain `<b>` and `<i>` are written as usual. Example: `<p data-hi="Agar {1} bada ho">If <code>x</code> is large</p>`.
- An element without `data-hi` shows the same text in both languages.
- `assets/practice.css` and `assets/practice.js` are only for the practice pages.
- `assets/search.js` is the search of every page. `assets/search-en.js` and `assets/search-hi.js` hold the text for the home page search; `tools/make_search.py` writes them.
- `assets/topics.js` lists the topic names, for the moment before that text has loaded. When you add or rename a heading, update its line there and its link in the page's `<nav>`.
- To preview, open `index.html` in a browser and try both languages.

## Sources

These are student notes, not an official IITM site. Sources are listed at the bottom of the pages that use them.
