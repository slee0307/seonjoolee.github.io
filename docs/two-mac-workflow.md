# Working on the portfolio from two Macs

GitHub is the shared source of truth:
https://github.com/slee0307/seonjoolee.github.io

Use one local clone per Mac at `~/Developer/seonjoolee.github.io`.
Do not place the working repository in iCloud Drive, Desktop, Documents, Dropbox,
or another synchronized folder. Do not copy project folders between Macs.

## On the second Mac

In GitHub Desktop, choose File → Clone Repository → URL. Enter the repository URL
above and use `~/Developer/seonjoolee.github.io` as the local path.
If that path already contains a repository, inspect it and preserve unpushed work
before choosing a new path or reusing it. Sign in through GitHub Desktop if needed.

For terminal users, in an empty destination:

```sh
mkdir -p ~/Developer
git clone https://github.com/slee0307/seonjoolee.github.io.git ~/Developer/seonjoolee.github.io
cd ~/Developer/seonjoolee.github.io
git config pull.ff only
git config push.default simple
git config fetch.prune true
```

These local settings are already configured on the working copy used for the merge.
They are not transferred by Git, so configure them on the other Mac as well.

## Before editing

1. Select this repository in GitHub Desktop and check that Changes is empty.
2. Click Fetch origin, then Pull origin if available.
3. Open this repository in your editor. Do not edit one of the old backup folders.

## When finished / before changing Macs

1. Review changed files and test the site locally.
2. Commit with a meaningful summary.
3. Push origin. Confirm there are no outgoing commits.
4. On the other Mac, fetch and pull before editing.

Avoid editing the same files simultaneously on both Macs. If Git reports a
conflict or divergence, preserve your local work and resolve it deliberately.
Do not force push or replace one repository with another folder copy.

## Local preview

```sh
cd ~/Developer/seonjoolee.github.io
python3 -m http.server 8766 --bind 127.0.0.1
```

Open http://127.0.0.1:8766/ in a browser. To test changes before a commit:

```sh
node --test tests/*.test.cjs
```

Keep the pre-merge backups until the live site has been checked successfully.
