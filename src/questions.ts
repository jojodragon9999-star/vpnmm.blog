import { readFileSync, readdirSync } from "node:fs";
type Answer = {
  id: string;
  title: string;
  aliases: string[];
  paragraphs: string[];
};
type Topic = { heading: string; source: string; answers: Answer[] };
export const units: Record<string, Topic> = {};
for (const file of readdirSync("content/questions")
  .filter((f) => f.endsWith(".txt"))
  .sort()) {
  const source = "content/questions/" + file;
  let group: Topic | undefined, current: Answer | undefined;
  for (const row of readFileSync(source, "utf8").split(/\r?\n/)) {
    if (!row.trim()) continue;
    if (/[<>]/.test(row)) throw Error("正文禁止 HTML " + row);
    const [name, title, ...aliases] = row.split("|");
    if (name.startsWith("@")) {
      const url = name.slice(1);
      if (!title || units[url]) throw Error(row);
      group = units[url] = { heading: title, source, answers: [] };
      current = undefined;
    } else if (title && group) {
      const id = "qa-" + name;
      if (
        !/^[a-z-]+$/.test(name) ||
        !aliases.length ||
        group.answers.some((a) => a.id === id)
      )
        throw Error(row);
      current = { id, title, aliases, paragraphs: [] };
      group.answers.push(current);
    } else if (current) current.paragraphs.push(row);
    else throw Error(row);
  }
}
export function reader(topic: Topic) {
  const content = topic.answers
    .map(({ id, title, paragraphs }) => {
      if (!paragraphs.length) throw Error(title);
      return (
        '<div class="reader-answer" id="' +
        id +
        '"><h3>' +
        title +
        "</h3>" +
        paragraphs
          .map(
            (p) =>
              "<p>" +
              p.replace(/\[([^\]]+)\]\((\/[^)]+)\)/g, '<a href="$2">$1</a>') +
              "</p>",
          )
          .join("") +
        "</div>"
      );
    })
    .join("");
  const links =
    topic.answers.length >= 4
      ? '<aside class="reader-toc" aria-label="问题目录">' +
        topic.answers
          .map((q) => '<a href="#' + q.id + '">' + q.title + "</a>")
          .join("") +
        "</aside>"
      : "";
  return (
    '<section class="deep-answers" id="reader-questions"><h2>' +
    topic.heading +
    "</h2>" +
    links +
    content +
    "</section>"
  );
}
