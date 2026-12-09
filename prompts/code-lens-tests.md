# Code Lens: Unnecessary Tests

Find tests and CI checks that cost maintenance without catching real bugs. Cover unit tests, golden files, fixtures and CI steps.

- Duplicates: the same behavior asserted in several tests, packages or CI steps.
- Tests of trivial code (accessors, constants, copies), of the standard library or of the test fakes themselves.
- Tests that cannot fail for the bug they claim to guard: assertions on values the test itself sets, CI steps that discard the output that would show the failure.
- Over-specified tests pinning incidental details (exact log text, field order, full messages where a substring suffices) that break on harmless refactors.
- Table cases that add no new branch; fixtures and goldens that duplicate others.

Each finding names the test, what it checks, why it is unnecessary or brittle (the other test that already covers it, or why it cannot fail), and the recommendation: delete, merge into a named test, or loosen to a given assertion. Coverage data (`go test -coverprofile` or equivalent) backs coverage claims. Also list the tests in scope that are genuinely valuable, so they are kept.
