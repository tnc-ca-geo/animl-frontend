# Design prototypes

Static, throwaway HTML prototypes for design review. They're served from a private S3 bucket behind CloudFront, with a shared Basic Auth password, so teammates can click around without the public seeing them.

- **URL (dev):** https://d1h5qb67xn9fj3.cloudfront.net
- **Username/password:** stored as `username:password` in the SSM SecureString `/animl/prototypes/basic-auth` (us-west-2, `animl` account).

  ```sh
  aws ssm get-parameter --name /animl/prototypes/basic-auth --with-decryption \
    --query Parameter.Value --output text --profile animl --region us-west-2
  ```

These files aren't part of the app build, and they're excluded from ESLint and Prettier.

## Layout

```
prototypes/
├── serverless.yml   # S3 bucket (private) + CloudFront (OAC) + CloudFront Function (Basic Auth)
├── deploy.sh        # deploy infra + sync site/ + invalidate cache
└── site/            # everything in here is published as-is
    ├── index.html   # landing page listing prototypes
    └── camera-admin/  # Cameras, Deployments & Locations redesign concepts
```

## Deploying

From this directory, with `npm install` already run in `animl-frontend`:

```sh
./deploy.sh                 # first deploy, or after changing serverless.yml / the password
./deploy.sh --content-only  # just publish changes to site/ (much faster)
```

Overrides: `STAGE` (default `dev`), `AWS_PROFILE_NAME` (default `animl`).

## Adding a prototype

1. Add a folder under `site/`, e.g. `site/new-thing/index.html`. Use relative links and plain `<script>` tags, with no build step.
2. Add a card for it in `site/index.html`.
3. Run `./deploy.sh --content-only`.

## How the password works

- A CloudFront Function runs on every viewer request, before the cache. It compares the SHA-256 of the request's `Authorization` header against a hash that `deploy.sh` computes from the SSM parameter.
- Only that hash reaches CloudFormation and CloudFront; the password itself does not.
- The same function rewrites "directory" URLs (`/camera-admin`, `/camera-admin/`) to `index.html`.
- The bucket blocks all public access. Only this distribution can read it, via Origin Access Control.

### Rotating the password

```sh
aws ssm put-parameter --name /animl/prototypes/basic-auth --type SecureString --overwrite \
  --value 'animl_prototype_viewer:<new-password>' --profile animl --region us-west-2
./deploy.sh   # full deploy, so the function picks up the new hash
```

This is one shared password, which is fine for low-stakes design review. If you need per-person access later, switch to Cognito auth at the edge.

## Tearing down

```sh
aws s3 rm s3://animl-prototypes-dev-830244800171 --recursive --profile animl --region us-west-2
../node_modules/.bin/serverless remove --stage dev
```
