# Access AWS

Helper scripts for AWS can be found in the `fdbt-aws` directory.

## Requirements

- AWS CLI
  - [cli-chap-install](https://docs.aws.amazon.com/cli/latest/userguide/cli-chap-install.html)
- Python 3.5 or greater
  - [Getting Started](../guides/getting-started.md#install-upgrade-python)
- `aws-azure-login` or [az2aws](#install-az2aws-optional)
  - [configure-aws-config](https://handbook.infinityworks.com/tools/aws#configure-aws-config)
- AWS CLI Session Manager Plugin
  - [session-manager-working-with-install-plugin](https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html)

## Getting an AWS account

AWS SSO is currently used to access the four AWS accounts, an Admin can add your corporate account to the required groups to grant you access to each of the accounts as required.

## Accessing AWS (Console)

Four SSO links will be shared with you, one for each AWS Account, upon SSO login you will be able to select your desired role if multiple are available to you.

## Accessing AWS (CLI)

We recommend [aws-azure-login](https://github.com/aws-azure-login/aws-azure-login).
If you already use [az2aws](#install-az2aws-optional), you can reuse the
[same AWS profiles](#config-setup).

### Install AWS CLI

[https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html](https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html)

### Install aws-azure-login

See the [aws-azure-login installation instructions](https://github.com/aws-azure-login/aws-azure-login#installation).

### Install az2aws (optional)

If you use Chrome or Edge and want to avoid a separate Chromium download, install
the [az2aws standalone binary](https://github.com/kuma0128/az2aws#standalone-binary).
With the profiles below, try the test account first.

```bash
az2aws --profile fdbt-test --mode gui
aws sts get-caller-identity --profile fdbt-test --query Arn --output text
```

Check that the ARN matches the test account and role before switching the shell helper.

### Shell Helper Functions

This helper will set the `AWS_PROFILE` and do the SSO login ([providing your config is setup as below](#config-setup))

```bash
function aws-dft-login() {
  aws-azure-login --no-prompt -p fdbt-$1 && export AWS_PROFILE=fdbt-$1
}
```

If you use az2aws, replace the line inside `aws-dft-login` with the following.
Set `azure_default_role_arn` for each profile if you have access to multiple roles.

```bash
az2aws --no-prompt -p "fdbt-$1" && export AWS_PROFILE="fdbt-$1"
```

This helper will remove your `AWS_PROFILE` from your current shell session

```bash
function unassume() {
    unset AWS_PROFILE
}
```

### Config setup

Add the following to your `~/.aws/config` file, updating the `azure_tenant_id`, `azure_app_id_uri`, `azure_default_username` and `azure_default_role_arn`:

```
[profile fdbt-core]
region=eu-west-2
azure_tenant_id=00000000-0000-0000-0000-000000000000
azure_app_id_uri=00000000-0000-0000-0000-000000000000
azure_default_username=email@example.com
azure_default_role_arn=arn:aws:iam::827855331226:role/ExampleRole
azure_default_duration_hours=1
azure_default_remember_me=true

[profile fdbt-test]
region=eu-west-2
azure_tenant_id=00000000-0000-0000-0000-000000000000
azure_app_id_uri=00000000-0000-0000-0000-000000000000
azure_default_username=email@example.com
azure_default_role_arn=arn:aws:iam::442445088537:role/ExampleRole
azure_default_duration_hours=1
azure_default_remember_me=true

[profile fdbt-preprod]
region=eu-west-2
azure_tenant_id=00000000-0000-0000-0000-000000000000
azure_app_id_uri=00000000-0000-0000-0000-000000000000
azure_default_username=email@example.com
azure_default_role_arn=arn:aws:iam::077142786865:role/ExampleRole
azure_default_duration_hours=1
azure_default_remember_me=true

[profile fdbt-prod]
region=eu-west-2
azure_tenant_id=00000000-0000-0000-0000-000000000000
azure_app_id_uri=00000000-0000-0000-0000-000000000000
azure_default_username=email@example.com
azure_default_role_arn=arn:aws:iam::154232459932:role/ExampleRole
azure_default_duration_hours=1
azure_default_remember_me=true
```
