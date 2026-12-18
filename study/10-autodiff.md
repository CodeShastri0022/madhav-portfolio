# Backpropagation as automatic differentiation

**Question:** How does a network know how much to change each weight?

**Applied in:** Neural Net from Scratch

## Key ideas

- Record every operation in a graph, then walk it backwards applying the chain rule: reverse-mode autodiff.
- One backward pass gives the gradient for every parameter, which is why training scales.
- Check gradients against finite differences; a mismatch means a bug in one local derivative.

## Read

- A. G. Baydin et al., Automatic Differentiation in Machine Learning: a Survey (2018)
