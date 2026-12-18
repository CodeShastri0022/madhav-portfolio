# Pricing options three ways

**Question:** Why compute the same price with three different methods?

**Applied in:** Options Pricer

## Key ideas

- Black-Scholes gives a closed form for European options under its assumptions.
- A binomial tree handles early exercise (American options) by working backwards through the tree.
- Monte Carlo handles path-dependent payoffs such as Asian options; its error shrinks with the square root of the number of paths, so report a confidence interval.

## Read

- J. C. Hull, Options, Futures, and Other Derivatives
- F. Black and M. Scholes, The Pricing of Options and Corporate Liabilities (1973)
