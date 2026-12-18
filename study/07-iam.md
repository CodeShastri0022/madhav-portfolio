# How AWS decides allow or deny

**Question:** In what order does AWS evaluate the policies that apply to a request?

**Applied in:** IAM Policy Simulator

## Key ideas

- An explicit Deny in any policy wins. Without one, the request also needs an Allow.
- Organisation SCPs and permission boundaries only limit what is allowed: they never grant anything on their own.
- Conditions use typed operators (StringLike, IpAddress, DateLessThan…), and a missing key makes most of them fail, which is a common source of surprises.

## Read

- AWS IAM User Guide: Policy evaluation logic
