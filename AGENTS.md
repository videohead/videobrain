# Agent Instructions

Consult `.github/instructions/instructions.md` for the project overview,
architecture, and development conventions.

## Testing

Use the shared [test-utilities](../test-utilities/) Docker image:

```bash
docker run --rm -v /opt/dev-projects/videobrain:/opt/dev-projects/videobrain:ro \
  -w /opt/dev-projects/videobrain test-utilities npx playwright test
```
