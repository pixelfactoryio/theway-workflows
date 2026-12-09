# Code Lens: Hand-rolled Logic

Find code that re-implements what already exists: the language's standard library at the version the project uses, a dependency already in the manifest (`go.mod`, `package.json`, ...), the template language's own functions (Helm/Sprig, ...), or a helper already in the repository.

- Parsing, validation or formatting (URLs, paths, dates, versions, globs) done by hand where a library function does it.
- Set, map, slice or string helpers the standard library now provides.
- Hand-written deep equality, cloning or merging of structured data.
- Retry loops, concurrency guards, caches or rate limiters duplicating a primitive or an existing helper.
- A second copy of logic that already lives elsewhere in the repository.

Each finding names the replacing facility exactly (package and function) and confirms it exists at the version in use (the manifest and the module cache or official docs), with a one-line sketch of the simpler code. Stylistic preferences are not findings.
