# Backtests that don't lie

**Question:** Why do most good-looking backtests fail live?

**Applied in:** Strategy Backtester

## Key ideas

- Look-ahead bias: a signal must only use data available before the trade.
- Costs and slippage turn many paper strategies negative.
- Trying many parameter sets inflates the best Sharpe ratio by luck alone; the deflated Sharpe ratio corrects for the number of trials.

## Read

- D. H. Bailey and M. López de Prado, The Deflated Sharpe Ratio (2014)
