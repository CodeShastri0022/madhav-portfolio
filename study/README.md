# Study branch

The reading behind each project. Every topic is one commit on this branch, so `git log` reads as a study log.

```bash
git checkout study
# write study/NN-topic.md: Question, Applied in, Key ideas, Read
git add study/NN-topic.md
git commit -m "study(<app>): <topic>"
git push origin study

git checkout main
node tools/build-study.mjs   # regenerates v4/study-data.js from this branch
git commit -am "Update study log" && git push origin main
```

The portfolio's Study log section is built from these commits, so each entry links to the real commit.
