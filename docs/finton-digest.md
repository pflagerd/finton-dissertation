# Digest: David J. Finton, "Cognitive Economy and the Role of Representation in On-Line Learning"

PhD dissertation (Computer Sciences), University of Wisconsin–Madison, 2002. Advisor: Yu Hen Hu. 265 PDF pages. Published since 2002.

Source copy: `/mnt/project-files/dissertation-site/pdf/dissertation-full.pdf`. The website version lives in `/mnt/project-files/finton-dissertation/` (one HTML page per PDF page).

**How to read page references.** Every reference gives the PDF page first and the printed page second, as "PDF 127 / p.114". From Chapter 1 on, printed page = PDF page − 13. The front matter uses roman numerals (roman i = PDF 3). The source text was extracted with pdftotext, which drops the Greek ε in several places (it prints "-adequacy" for "ε-adequacy"). This digest restores it.

**What this is.** A working summary written from a full read of the text, so later questions can be answered without rereading the PDF. Quotes are kept short and marked. Everything else is paraphrase. Where this digest gives an approximate page ("about PDF 114"), the exact page was not pinned down. Check the PDF before quoting anything as David's exact words.

---

## 1. The dissertation in plain words

An agent that learns by trial and error (reinforcement learning, RL) has to decide which situations count as "the same". If it treats every slightly different situation as new, it can never learn a large or continuous task, because it never sees the same situation twice. If it lumps too much together, it can't tell apart situations that need different actions, and it makes bad choices.

David's answer borrows the psychologist's idea of **cognitive economy**: a good set of categories gives you the most useful information for the least mental effort. Experts are good at this. A chess master or a doctor reading a blood smear knows "what to look for" and ignores the rest.

He turns that idea into precise rules stated in terms of the agent's expected rewards:

- A distinction between two states matters only if failing to make it would make the agent choose a noticeably worse action (a **policy distinction**), or would hide a state that is much better or worse than its neighbours (a **value distinction**).
- Errors in the agent's value estimates that don't change its decisions are harmless ("benign") and can be ignored. Earlier methods, which tried to minimise all prediction error, wasted effort on them.
- He defines a standard of "good enough" called **ε-adequacy**: the representation lets the agent learn to act with a loss of at most ε at any single decision (**incremental regret**).
- He defines when two states are **compatible**, meaning they can safely share a category. He then proves (Theorem 5.1) that a partition which keeps incompatible states apart is ε-adequate.

Finally he builds an algorithm that learns its own categories while learning the task. It notices "surprising" states, investigates them with short experiments, and splits or merges regions according to the compatibility test. It is tested on two classic control problems:

- **Puck on a hill:** it built a 24-category representation from scratch that performed as well as the ideal two-category split. It beat representations based on Moore's VRDP and on Yendo Hu's controllability quantization.
- **Pole balancing:** it built a 26-category representation from scratch that balanced the pole for over 100 million steps. Its test performance was comparable to the hand-designed 162-box representation that is standard in the literature.

**Abstract:** PDF 3 / roman i.

---

## 2. Thesis and main contributions

**Central question** (§1.1, PDF 15 / p.2): how can an autonomous agent construct a good representation of its world while it is learning the task, that is, learn "what to look for"? The analysis deliberately works with the steady-state "true" action values, and leaves aside the dynamics of how they are learned.

**Contributions as he lists them** (§1.4, PDF 42–43 / p.29–30):

1. A criterion of learnability for representations, based on the loss allowed at each state (incremental regret).
2. A definition of feature importance in terms of action values.
3. A characterisation of necessary distinctions (policy and value distinctions).
4. State-compatibility criteria, with a proof that separating incompatible states yields a learnable (ε-adequate) representation.
5. Generalized action values: the true values of a task depend on the representation, and are properties of it.
6. An algorithm that builds a representation on-line from these criteria, demonstrated on the puck and pole tasks.

**Restatement in the Conclusion** (§7.1, PDF 252–253 / p.239–240). The new concepts are:

- generalized action values
- action preference sets
- feature importance
- pure and mixed sets of states
- sound decisions
- policy and value distinctions
- incremental regret
- state compatibility
- representational adequacy

Its five key ideas, paraphrased:

- The representation changes the nature of the task through how it generalizes over states. Generalization is essential in continuous worlds.
- Some distinctions are needed to predict all action values accurately but are irrelevant to the agent's decisions. Cognitive economy filters them out, "unlike previous approaches".
- Feature importance is tied to making distinctions that matter, and can be defined from generalized action values.
- Generalizing over incompatible states makes a representation inadequate. Compatibility criteria can bound the loss below a tolerance.
- Function approximation for RL must take state compatibility into account, including differences in preferred policy.

**Signature phrase** (§3.7, PDF 133 / p.120): "Wisdom consists in knowing which details matter, and when we may safely ignore them."

---

## 3. Front matter (PDF 1–13)

- **Title page:** PDF 1–2.
- **Abstract:** PDF 3 (roman i). It applies cognitive economy to representation in on-line RL. It defines feature importance, sound decisions, state compatibility and necessary distinctions in terms of expected rewards, and proves that the compatibility criteria give representations meeting a learnability standard. It reports experiments on the puck-on-a-hill and pole-balancing tasks.
- **Acknowledgements:** PDF 4, dated December 2001. He thanks:
  - his advisor Yu Hen Hu
  - committee members Peter Andreae, Eric Bach, Rick Jenison and Mark Craven
  - NASA Johnson Space Center (Graduate Student Researchers Program fellowship, sponsor Robert Shelton)
  - Lloyd Smith and Stephen Dembski
- **Contents:** PDF 5–9. **List of Tables:** PDF 10 (18 tables). **List of Figures:** PDF 11–13 (50 figures).

---

## 4. Chapter 1: Introduction (PDF 14–45 / p.1–32)

**Epigraph:** Samuel Butler.

**Opening examples of expertise.** A medical student first sees nothing in a blood smear, then learns what to look for (MacKinney). De Groot's chess masters (1965) perceive a position in terms of meaningful configurations rather than individual pieces.

**§1.1 The problem** (PDF 15 / p.2). The central question in §2 above. The agent has to learn both the task and the representation, on-line.

**§1.2 Reinforcement learning overview** (PDF 17 / p.4).

- The defining feature of RL is that feedback is a sparse, delayed number from a "critic", not a correct answer from a teacher.
- Applications cited: TD-Gammon (Tesauro 1995), elevator dispatching (Crites & Barto 1996), space shuttle job-shop scheduling (Zhang & Dietterich 1996).
- **History** (PDF 20–21 / p.7–8):
  - Thorndike's Law of Effect (1911)
  - optimal control and Markov decision processes
  - temporal-difference ideas: Samuel's checkers (1959), Holland's bucket brigade (1986), the Adaptive Heuristic Critic (Barto, Sutton & Anderson 1983; Sutton 1984), Sutton's TD(λ) (1988)
  - Watkins' Q-learning (1989)
- His own work builds on value iteration and Q-learning.

**§1.2.5 Gridworld example** (Fig 1, PDF 22 / p.9).

- A 5×4 grid with start S at (2,3) and goal G at (4,2). The reward is +1 for reaching the goal and −1 for bumping a wall. There are four actions.
- Table 1, maximum returns (PDF 25 / p.12); Table 2, the full table of Q(s,a) (PDF 27 / p.14).
- He uses "discrete representation" for what is usually called tabular.
- He also illustrates the Markov property, how values propagate backwards from the goal, and why exploration is needed.

**§1.3 The representation problem** (PDF 28 / p.15).

- Learning cost grows roughly quadratically with the number of states (citing Kaelbling, Littman & Moore 1996), so state generalization is essential.
- Definitions introduced informally:
  - generalized states
  - features as intension vs sets of states as extension
  - fuzzy (graded) membership
- **Preference sets:** cells (1,4) and (2,4) both prefer {right, down}, so they can share a category. Fig 2 (PDF 32 / p.19) partitions the gridworld by preferred actions.
- Grouping states by equal maximum return fails. (4,1) and (4,3) have the same value but need different actions.
- Granularity is a continuum, and resolution may need to vary across the space.

**§1.3.2 Against plain gradient descent** (PDF 34–37 / p.21–24).

- Minimising value error can't tell benign generalization from harmful generalization.
- Splitting on any difference in action values creates irrelevant distinctions. Example: Q((1,3),up) = γ⁵ vs Q((1,4),up) = γ⁵ − 1 differ, yet the difference doesn't matter to the decision.

**§1.3.3 Cognitive economy** (PDF 37–42 / p.24–29).

- Rosch (1978): categories should "provide maximum information with the least cognitive effort".
- Semantic memory studies: Collins & Quillian (1969); Conrad (1972).
- Categorical perception: Harnad (1987); Bornstein (1987); Berlin & Kay (1969) on the eleven basic colour terms; Snowdon (1987).
- Werker & Tees (1984): infants lose the ability to hear non-native phonetic contrasts between about 6 and 12 months of age.
- More de Groot material on chess perception.

**§1.4 Contributions** (PDF 42–43 / p.29–30) and **§1.5 Chapter preview** (PDF 43–45 / p.30–32).

---

## 5. Chapter 2: Reinforcement learning background and prior approaches to representation (PDF 46–88 / p.33–75)

**Epigraph:** Douglas Adams, *Mostly Harmless*.

### §2.1 The RL framework (PDF 47 / p.34)

- The environment is a tuple (S, A, Ps, Pr): states, actions, transition probabilities and reward probabilities. Fig 3 shows the agent and environment loop (PDF 49 / p.36).
- **Assumptions** (PDF 50–53 / p.37–40):
  - a finite, small action set
  - the Markov property
  - observable state
  - episodic tasks with absorbing terminal states
  - infinite-horizon discounted return
- The standard of success is to act optimally with minimal effort.

### §2.2 Q-learning (PDF 53 / p.40)

- Policy values Vπ and Qπ.
- Bellman equations and Bellman optimality, Eqs 1–4 (PDF 55–56 / p.42–43).
- The one-step Q-learning update, Eq 5 (PDF 57 / p.44).

**Three-node worked example** (Fig 4, PDF 58 / p.45). States x and y, with terminal state w.

- Moving between x and y earns −1.
- "Up" from x earns +10 and ends the episode. "Up" from y earns +100 and ends the episode.
- γ = 0.9.
- Under a stochastic policy π, Eqs 6–8 give Vπ(x) ≈ 26.3 and Vπ(y) ≈ 38.2 (PDF 58–59 / p.45–46).
- Under the optimal policy, V*(x) = 89 and V*(y) = 100 (PDF 60 / p.47).
- A first-visit Monte Carlo estimate from five sample episodes gives Vπ(x) ≈ 38.7 (PDF 61 / p.48).
- He then traces Q-learning on the same episodes with α = 0.1 (PDF 62 onward / p.49).
- Optimal action values: Q*(x, right) = 89, Q*(x, up) = 10, Q*(y, left) = 79.1, Q*(y, up) = 100.

### §2.2.3 Convergence (PDF 64 / p.51)

He states the Watkins & Dayan (1992) conditions for Q-learning convergence: every state-action pair keeps being sampled, and learning rates decay appropriately.

### §2.2.4 Practical issues (PDF 65–70 / p.52–57)

- **Exploration:** ε-greedy, Boltzmann/softmax, and Kaelbling's interval estimation (1993).
- **Learning-rate schedules:** for example α₀/n.
- **The need for state generalization.** Fig 5 (PDF 68 / p.55) shows a 100×100 grid where states x and y share a generalized state S4. That is harmful for one goal G and harmless for another goal G2. So whether a generalization is good depends on the task, not just on the geometry.
- **Linear form:** Q(x,a) = Σ wᵢ fᵢ(x,a).
- In the extreme, lumping all states into one makes the value converge to that of a random walk.

### §2.3 Survey of prior approaches (PDF 70–88 / p.57–75)

He groups prior work into three families.

**1. Gradient descent on value error** (PDF 71–75 / p.58–62; Eqs 9–12 on PDF 72 / p.59; mean squared error). Problems:

- the training samples are not representative
- early error signals are false, because values are not yet grounded in reward
- the method is blind to the difference between benign and harmful errors

**2. Finding "important regions"** (PDF 75 / p.62).

- Two-action 10×10 gridworld (Fig 6, PDF 76 / p.63): Q((x,y),a) = γ^(19−(x+y)). The only thing that matters is whether you're on the top row or the right edge.
- Fig 7 (PDF 79 / p.66) shows the decision surface Q(s,right) − Q(s,up).
- Frequency-based methods allocate resolution where states are visited often, not where decisions matter, so they fail here. Examples: Kohonen self-organizing maps (1990), radial basis functions, Holdaway (1989), Wang & Hanson (1993). Fig 8 (PDF 81 / p.68) plots the state-visit distribution.
- Variable Resolution Dynamic Programming (VRDP, Moore 1991) is discussed on PDF 81–82 / p.68–69.
- Parti-game (Moore & Atkeson 1995) is discussed on PDF 82–83 / p.69–70.

**3. Splitting on different action values** (PDF 83 / p.70).

- Methods: the G-algorithm (Chapman & Kaelbling 1991), and McCallum's U-Tree and Utile Distinction Memory (1995).
- Fig 9 (PDF 85 / p.72) illustrates hidden state / perceptual aliasing.
- He critiques the Markov-style "split when values differ" criterion. Example: states with action values (1.0, −0.2, 0.3) and (0.99, 0.4, 0.3) differ, but both prefer the first action by a wide margin, so they need not be split (PDF 86 / p.73).

### §2.3.4 What success looks like (PDF 87–88 / p.74–75)

Fig 10 shows three successful partitions of the two-action gridworld:

- top / right / interior
- interior merged with top
- a diagonal split

Several quite different representations are equally good for the task.

---

## 6. Chapter 3: Cognitive economy and the framework for representation (PDF 89–133 / p.76–120)

**Epigraph:** Alan Kay, "Point of view is worth 80 IQ points."

This is the conceptual heart of the dissertation.

### §3.1 Representation as environment (PDF 89–93 / p.76–80)

- Fig 11 (PDF 92 / p.79): the agent's representation simplifies the environment. In effect the representation is the environment the learner sees.
- Accurate action values are not an end in themselves. What matters is good decisions (PDF 93 / p.80).

### §3.2 Cognitive economy (PDF 93–96 / p.80–83)

- Sources quoted: Rosch (1978), Rescher (1989, *Cognitive Economy*), Sutton & Barto (1998), Hu & Fellman (1996).
- **§3.2.2, three aspects of cognitive economy** (PDF 96 / p.83):
  1. the size of the feature set (compare minimum description length)
  2. relevance of features
  3. making the necessary distinctions

### §3.3.1 The model (PDF 98–103 / p.85–90)

- **Linear architecture:** Q(s, a_k) = Σᵢ w_ik fᵢ(s) (Eq 13). Weight update Δw = α(target − Q)·f (Eqs 14–15). All on PDF 98 / p.85.
- **Two kinds of target** (PDF 99 / p.86): the whole-path (Monte Carlo) return (Eq 16) and the one-step (TD(0)) target (Eq 17).
- Detector outputs are normalized to [0,1].
- With one detector per state, the model reduces to ordinary Q-learning (Eq 18, PDF 101 / p.88).
- **Representations covered:**
  - partitions ("boxes", Michie & Chambers 1968)
  - coarse coding (Hinton 1984; Albus 1981, CMAC)
  - continuous detectors such as Gaussians
- **Notation:** υ^π (upsilon) denotes true values under the representation.

### §3.3.2 Assumptions (PDF 103–105 / p.90–92)

- The task is a control task with a forced choice of action.
- Irrelevant information exists in the input.
- Resources are bounded. He quotes Herbert Simon (1957) on bounded rationality.

### §3.3.3 Definitions (PDF 106–113 / p.93–100)

- **Feature** (following Duda & Hart 1973) and **feature detector** f: S → [0,1]. Fig 12 (PDF 107 / p.94) shows a graded detector for "tall".
- **Recognition set:** S_f = {s : f(s) > 0} (PDF 108 / p.95).
- **Generalized state:** a group of states treated alike (PDF 108 / p.95).
- **Preferred action set** pref(s): the optimal actions at s. **pref_ε(s)** is the set of actions within ε of the best (PDF 109 / p.96).
- **Pure set:** all states share a common preferred action. **Mixed set:** they don't. **ε-pure** is defined likewise (PDF 109 / p.96).
- **Fig 13** (PDF 110 / p.97), 4×4 gridworld:
  - (a) A top / interior / right partition is effective, even though part of the interior (left of the diagonal) appears to prefer "up".
  - (b) Overlapping binary detectors can make the task unlearnable.
  - (c) Two Gaussian detectors are learnable despite mixed sets.

### §3.4 Feature importance (PDF 113–116 / p.100–103)

- Important features are marked by widely separated action values (Fig 14, PDF 114 / p.101).
- This builds on his earlier work, Finton & Hu (1994, 1995), on importance-based feature extraction.
- **Two-action definition:** I(f_j) = |w_j1 − w_j2| / 2.
- He states three properties a general importance measure should have. Candidate generalizations include the gap between the best action and the closest non-preferred action, or the standard deviation of the action values.
- A fully general definition is left to future work.

### §3.5 Necessary distinctions (PDF 116–132 / p.103–119)

**Kinds of distinction:**

- **Policy distinction:** states that need different actions must be separated (Fig 15, PDF 117 / p.104).
- **Unnecessary distinction:** a split that changes nothing about the decision (Fig 16, PDF 118 / p.105).
- **Value distinction:** a state much better or worse than its group must be separated, so that earlier states can learn to seek or avoid it (Fig 17, PDF 119 / p.106).
- Policy distinctions look forward, to the decision at hand. Value distinctions look backward, serving decisions made earlier. Fig 18 (PDF 120 / p.107).

**Sound decisions** (PDF 120 / p.107): choosing actions whose loss relative to the best is within tolerance.

**Incremental regret** (Fig 19, PDF 121–122 / p.108–109).

- Compare R, the expected long-term reward from taking the representation's chosen action and then acting optimally, with the best possible value.
- The difference is the incremental regret of one decision.
- He notes this is a different use of "regret" from the bandit-problem literature (Berry & Fristedt 1985).

**§3.5.4 Formal definitions** (PDF 123–128 / p.110–115):

- **Def 3.1, Q1(s,a)** (PDF 125 / p.112): the value of taking action a at s under the representation's generalized values for the next step, then continuing optimally.
- **Def 3.2, V1(s)** (PDF 126 / p.113): the maximum of Q1 over actions.
- **Def 3.3, pref1_ε(s)** (PDF 126 / p.113): the actions whose Q1 is within ε of V1.
- **Def 3.4, ε-adequacy** (PDF 127 / p.114). Given δ ≤ ε, a representation is ε-adequate if, for every state s:
  - |V1(s) − V(s)| ≤ ε, and
  - pref_δ(s) ⊆ pref1_ε(s).

  In words: the representation's value for each state is within ε of the truth, and every action the agent might greedily choose (within δ) is one that is truly within ε of best.
- **The "frontier" of learning** (PDF 128 / p.115): values become reliable from the terminal states backwards.

**§3.5.5 State compatibility** (PDF 129–132 / p.116–119).

- The idea is compared to the vigilance test in ART networks (Carpenter & Grossberg 1988). Fig 20 (PDF 130 / p.117).
- **Def 3.5** (PDF 131 / p.118; Eqs 19–22): states s1 and s2 are compatible if all of these hold:
  - pref1_ε(s1) = pref1_ε(s2)
  - |V1(s1) − V1(s2)| ≤ δ
  - pref1_δ(s1) = pref1_δ(s2) when δ ≤ ε/2, and otherwise pref1_0(s1) = pref1_0(s2), meaning the same best actions

### §3.6 Feature extraction and §3.7 summary (PDF 132–133 / p.119–120)

Feature extraction is recast as grouping compatible states and separating incompatible ones.

---

## 7. Chapter 4: Generalized action values (PDF 134–170 / p.121–157)

**Epigraph:** Einstein.

**Main point.** Once states are generalized, the "true" action values are no longer the values of individual states. They are properties of the representation, of the policy, and of the learning target (one-step vs whole-path).

### §4.1–4.2 Running example (PDF 134–137 / p.121–124)

- A 4×4 gridworld with two actions, up and right. Fig 21 (PDF 136 / p.123) shows three representations: discrete, partition, and coarse-coded.
- Tables 3–4 (PDF 137 / p.124) give the discrete values for up and right.
- **Notation:** υ0 is the one-step (TD(0)) value; υ1 is the whole-path (Monte Carlo, TD(1)) value.

### §4.3 Region-action values (PDF 138 / p.125)

- **Eq 23:** υ(Sᵢ, a) = Σ_s Pr{s | Sᵢ} υ(s, a). A region's value is the visit-probability-weighted average of its states' values.
- Eqs 24–26 (PDF 139 / p.126) develop this further, including when a policy is valid under the representation.
- **Generalized Bellman optimality equations:** Eqs 27–28 (PDF 141 / p.128).

### §4.3.1 Worked example (Fig 22, PDF 142 / p.129)

The 4×4 grid is partitioned into top, right and interior regions.

- **Whole-path values** (Tables 5–6, PDF 144 / p.131): top/right ≈ 0.903; interior ≈ 0.659 for both actions.
- **One-step values** (Tables 7–8, PDF 147 / p.134): top/right = 1/(3 − 2γ) ≈ 0.833; interior "up" ≈ 0.625, "right" ≈ 0.563. Eq 29 is on PDF 145 / p.132.
- **Lesson:** whole-path (Monte Carlo) values violate the Bellman equations under generalization. One-step and whole-path targets lead to different generalized values, and the choice matters.

### §4.4 Two ways to define values with overlapping detectors (PDF 148–156 / p.135–143)

**Method 1, soft state aggregation** (Singh, Jaakkola & Jordan 1995). Eqs 30–33, PDF 149–150 / p.136–137.

**Method 2, error minimization** (PDF 150–156 / p.137–143), in three variants:

- "democratic" error (Eq 34)
- regional errors weighted by the state distribution Pπ (Eq 35)
- global (system) mean squared error (Eq 36)

Eqs 34–36 are on PDF 152 / p.139. Eq 38 (PDF 154 / p.141) gives the solution as a weighted average. Eq 41 (PDF 155 / p.142) is the global least-squares solution, which coincides with the others for partitions.

### §4.4.3 Coarse-coded example (PDF 156–162 / p.143–149)

- Two Gaussian detectors centred at (2,3) and (3,2).
- Table 9 (PDF 157 / p.144) gives state probabilities under a random policy.
- **Soft state aggregation:** Table 10 (PDF 158 / p.145) gives values 0.129 and 0.562. Figs 23–24 (PDF 158–159 / p.145–146).
- **True whole-path values:** Tables 11–12 (PDF 160 / p.147).
- **Regional error minimization:** Table 13 (PDF 160 / p.147) gives values 0.281 and 0.763. Figs 25–26 (PDF 161–162 / p.148–149).

### §4.5 Convex Generalization Property (CGP) (PDF 160–166 / p.147–153)

- **Def 4.1** (PDF 160 / p.147) and **Eq 42** (PDF 163 / p.150): a generalized value has the CGP if it is a convex combination (a weighted average) of the true values of the states it covers. It then always lies between their minimum and maximum.
- CGP holds for soft state aggregation and for regional error minimization.
- It does **not** hold for global error minimization. Counterexample: three Gaussian detectors with an edge reward of 0.1 give generalized values −1.97, 1.87 and 0.69 (Table 14, PDF 165 / p.152; Figs 27–28, PDF 165–166 / p.152–153). These fall outside the range of any true value.
- CGP is one of the assumptions used in Chapter 5's proof.

### §4.6 Discrete surfaces and §4.7 summary (PDF 167–170 / p.154–157)

- Figs 29–30 (PDF 168–169 / p.155–156) show the discrete-representation value surfaces for comparison.
- **Tension:** coarse coding gives robustness and smooth generalization, but it blurs feature importance and decision boundaries.

---

## 8. Chapter 5: State compatibility guarantees ε-adequacy (PDF 171–203 / p.158–190)

**Epigraph:** Joseph Weizenbaum.

**Purpose:** prove that the compatibility criteria of Chapter 3 are not ad hoc. The proof covers representations whose detectors separate states orthogonally, meaning partition-like detectors.

### §5.1 Definitions restated (PDF 172–175 / p.159–162)

- Defs 5.1–5.8 restate Q, V, pref, Q1, V1, pref1, ε-adequacy and state compatibility formally.
- **Def 5.9:** a*(s), the best action at an individual state.
- **Def 5.10:** â, the best action for a generalized state.
- Eqs 43–46 (PDF 174 / p.161) are the compatibility conditions as used in the proof.

### §5.1.2 Why each condition is needed (PDF 175–178 / p.162–165)

Each counterexample drops one condition and shows the result can fail:

- **Table 15** (δ = 0.08, ε = 0.2; PDF 176 / p.163): inconsistent action rankings let a bad action a4 into pref_δ.
- **Table 16** (δ = 0.15, ε = 0.2; PDF 177 / p.164): when δ > ε/2 the stricter rule (Eq 46, identical best actions) is needed.
- **Table 17** (δ = 0.1, ε = 0.2; PDF 177 / p.164): allowing a value tolerance of ε rather than δ is too loose (1.0 − 0.783 > 0.2).
- **Table 18** (PDF 178 / p.165): failure when Eq 43 is not met.

### §5.2 The proof (PDF 179–195 / p.166–182)

- **Def 5.11, state separation** (PDF 180 / p.167): s1 and s2 are separated if f(s1)·f(s2) = 0 for every detector f, so no detector responds to both.
- **Lemma 5.1 and Corollary 5.1** (PDF 181 / p.168): consequences of separation.
- **Def 5.12, Common Assumptions** (PDF 181 / p.168; continuing to about PDF 185):
  - a finite state set
  - the CGP holds
  - detector outputs sum to 1 at every state
  - the learned values equal the one-step generalized values (Q1 = υ0^π)
- **Lemma 5.2** (PDF 185–187 / p.172–174): a generalized value over mutually compatible states is a convex combination of compatible values, so it stays within tolerance.
- **Lemma 5.3** (PDF 187 / p.174).
- **Theorem 5.1, "State compatibility guarantees ε-adequacy"** (PDF 188 / p.175): if a representation separates every pair of incompatible states, it is ε-adequate.
  - Case δ ≤ ε/2: PDF 188–192 / p.175–179.
  - Case ε/2 < δ ≤ ε: PDF 192–195 / p.179–182.
  - He judges the δ ≤ ε/2 case more useful in practice, because values are noisy.
  - Equations 47 onward (through about Eq 56) are used inside the proof (PDF 181–190 / p.168–177).

### §5.3.1 Necessary conditions (PDF 195–197 / p.182–184)

- The theorem gives sufficient conditions only. Necessary conditions are hard to state.
- He compares McCallum's criteria.
- Fig 31 (PDF 196 / p.183): a value distinction that may or may not be necessary, depending on the rewards (r_zx, r_zy) of the states leading into it.
- Making extra distinctions costs no reward, only economy.

### §5.3.2 The case for partitions (PDF 198–200 / p.185–187)

- Coarse coding trades importance for robustness.
- An ε-adequate partition always exists, because the fully discrete representation is trivially ε-adequate.
- Feature extraction can be seen as re-coding toward more localist (partition-like) representations.

### §5.4 Appendix to Chapter 5: convex combinations (PDF 201–203 / p.188–190)

- Def 5.13 defines a convex combination.
- Lemmas 5.4–5.7 are supporting facts about convex combinations and intervals [x_min, x_max]. Example: a convex combination of convex combinations is itself one.

This is the only appendix in the dissertation.

---

## 9. Chapter 6: On-line feature extraction, algorithm and case studies (PDF 204–250 / p.191–237)

**Epigraph:** Alan Hovhaness.

### §6.1 Approach and methodology (PDF 204–210 / p.191–197)

- Two ideas from earlier chapters are applied:
  - The ε-adequacy test is used to spot surprising states.
  - The compatibility test is used to decide when to split a region, comparing a state against its region's prototype.
- **How it differs from his earlier importance-tuning work** (§6.1.1, PDF 205–207 / p.192–194):
  - It generates new detectors as needed.
  - It ignores errors unless they change the policy or a state's value.
  - It needs complete action-value profiles, so it uses active learning (choosing start states for short experiments).
- **Methodology** (§6.1.2, PDF 207–210 / p.194–197):
  - There are two stages: first generate a representation, then test it by inserting it, frozen, into a separate test learner.
  - Learning curves are averaged, with training batches alternating with no-learning test batches.
  - Training trials start from the central third of the observed state space; test trials from the central quarter.
  - Benchmarks cited: Michie & Chambers 1968; Barto, Sutton & Anderson 1983; Sutton 1984; Anderson 1986; Finton & Hu 1994; Yendo Hu 1996; Hu & Fellman 1996; Likas 2001.

### §6.2 The algorithm (PDF 210–226 / p.197–213)

**§6.2.1 Structure** (PDF 210–213 / p.197–200).

- **Regions:** the state space is partitioned into nearest-neighbour (Voronoi) regions around prototype states. Merged regions become compound regions whose primary prototype is the one with the lowest index.
- **Main loop:** ordinary Q-learning, plus a stack of surprising states that is processed with mini-trials at the end of each trial. A split adds the surprising state as a new prototype.
- **Fig 32, top level** (PDF 212 / p.199):
  - Update Q(j,a) if the next state is terminal or is a reliable source.
  - Push the state on the stack if it is surprising, has never been investigated, or a weighted coin flip says so. The coin flip keeps sampling going, which Q-learning's convergence requires.
  - Process the stack when a terminal state is reached.
- **Reliability:**
  - reliable_source(): at least one action at the state has been updated at least MIN_UPDATES times.
  - reliable_prototype(): every action has been updated that often. This stricter test is used for feature-extraction decisions.
  - Terminal reinforcement is always reliable.
  - The looser test for value backups avoids deadlock in cyclic tasks like puck and pole.
  - MIN_UPDATES = 3 in these experiments (PDF 213 / p.200).

**§6.2.2 Recognizing surprising states** (PDF 213–215 / p.200–202; Fig 33, PDF 215 / p.202).

- The agent only sees the outcome of one action, not the full profile, so the test is an approximation of ε-adequacy.
- It recomputes the region's values with the new information for the observed action, then flags the state if either:
  - the region's value would change by more than ε (a value distinction), or
  - some action in the region's current pref_δ would drop out of the new pref1_ε (a policy distinction).
- **δ** is how close to optimal an action must be to be chosen greedily. **ε** is the maximum incremental regret tolerated.

**§6.2.3 Investigating surprising states** (PDF 216–218 / p.203–205; Fig 34, PDF 218 / p.205).

- The stack is last-in, first-out, so states near the ends of episodes are explored first. Values are learned from the frontier backwards, without wasted backups from ungrounded interior states.
- It is a **replacing stack**. Pushing a state removes any earlier state from the same region, so stack size is bounded by the number of regions, and each region is investigated at most once per session. This matters in continuous spaces, where exact states never repeat.
- **Investigation:** for each action, run a mini-trial from the state until it leaves the region, reaches a terminal state, or times out. The result is a full action-value profile, gathered all at once so the values are consistent with each other.
- **Learning rate for active updates:** 1/Updates(j,a), floored at 1/ENOUGH_SAMPLES. This makes the estimate a running average of everything seen.

**§6.2.4 Adding and merging regions** (PDF 219–222 / p.206–209; Figs 35–36, PDF 221–222 / p.208–209).

- Feature extraction runs only every FE_INTERVAL trials, so values can settle between changes to the representation.
- If reliable information shows a state is incompatible with its region's primary prototype, the state is usually added as a new prototype.
- Exception: if the nearest-neighbour prototype is itself incompatible with the primary, it is detached to head its own region. If the state is compatible with it, no new prototype is added.
- **Consolidation:** every CONSOLIDATE_TRIGGER feature-extraction calls, all pairs of primary prototypes are checked, and compatible, reliable pairs are merged.
- **should_split(s1, s2):** all actions are reliable from both states, and the states are not compatible.
- **compatible()** (Fig 36): the Def 3.5 test with δ = ε. That is, the two states must have:
  - values within ε
  - the same best-action set
  - the same within-ε action set

  He notes that δ = ε is allowed by the criteria and seemed to generate fewer irrelevant states.

**§6.2.5 Further considerations** (PDF 223–226 / p.210–213).

- **Limitations:**
  - Episodic tasks are needed, though a task can often be made episodic.
  - The system state must be resettable at will. This is fine in simulation but not always in the real world.
  - The task must not be too stochastic.
- **Why nearest-neighbour regions:** they handle irregular shapes, a split just adds a prototype, and the prototype sits at the geometric centre of its region. The drawbacks are that merging ignores whether regions are neighbours, and scaling needs a smarter implementation.
- **It is still Q-learning:** Q-learning doesn't dictate how backups are distributed, only that sampling continues.
- **Non-active alternatives:**
  - Split immediately on the surprising test, using reliable_prototype, and let consolidation clean up.
  - Store every (s, a, r, s′) transition with its prototype and build an internal model to query instead of resetting the world. This is related to Prioritized Sweeping (Moore & Atkeson 1993).
- **Practical finding:** adding top-level Q-learning updates and letting values settle between feature-extraction calls both improved performance.

### §6.3 Initial tests (PDF 226–227 / p.213–214)

- **Gridworld:** the system found good representations, whether starting from scratch or refining a supplied one. It merged irrelevant detectors and completed incomplete representations.
- **Fixed-representation pole tests:** three controllers were compared on the 162-box representation, over 10 seeds each:
  - enhanced Q-learning
  - Monte Carlo
  - the active learner, without top-level updates
- The success criterion follows Likas (2001): a trial from a random start reaching 120,000 steps, then a no-learning trial from equilibrium also reaching 120,000 steps.
- **Results:** Monte Carlo succeeded in 8 of 10 sets; enhanced Q-learning and the active learner each succeeded in 9 of 10. This is evidence that the active system learns action values well enough to base compatibility judgments on.

### §6.4 Case study: puck on a hill (PDF 227–239 / p.214–226)

**Task** (Yendo Hu 1996; Fig 37, PDF 228 / p.215).

- A puck on a hill shaped y = −0.3x², confined to −2.4 < x < 2.4, pushes left or right with force ±3.0 N.
- Parameters: m = 1 kg, g = 9.8 m/s², Δt = 0.02 s.
- The state is (position x, velocity v). The only reward is −1 for hitting a wall, which ends the episode.

**§6.4.1 Analysis** (PDF 229–232 / p.216–219).

- Gravity beats the thrusters beyond |x| ≈ 0.54 m at zero velocity. The "point of no return" moves outward if the puck is already moving toward the centre.
- **Controllable states** form a diagonal band (Fig 38, PDF 230 / p.217), computed on a 0.01 grid. States outside the band are "doomed".
- **Critical states** are on the band's edges:
  - "must-push-left" states form the top curve
  - "must-push-right" states form the bottom curve
  - the middle is "don't care"
- A single diagonal line, v = −1.7615x, separates the two critical sets (Fig 39, PDF 231 / p.218). So the ideal representation has just two categories.
- The optimal policy is not simply "push toward the centre". With enough rightward velocity you push left even when on the left side.

**§6.4.2 Results** (PDF 232–239 / p.219–226).

- **Test protocol:** 10 averaged learning curves; each score is the median trial length over 50 no-learning trials; test trials capped at 5,000,000 steps.
- **From scratch:** the system generated 24 prototype regions (Fig 40, PDF 233 / p.220). After 50,000 training steps, both this representation and the ideal diagonal split scored the 5,000,000-step cap.
- **From a good seed:** seeded with the two points (0.268, 0.620) and (−0.268, −0.620), it added only two more states, at the usual failure points (Fig 41, PDF 234 / p.221). This took 207 trials, the last running over 100 million steps. It shows the criteria don't generate unnecessary states.
- **Control representations:**
  - the diagonal split
  - a uniform 10×10 grid
  - a VRDP-inspired partition (Fig 42, PDF 236 / p.223)
  - an enhanced VRDP partition with most boxes from the failed first trial removed (Fig 43, PDF 237 / p.224)
  - Yendo Hu's controllability quantization (Fig 44, PDF 238 / p.225)
- **Original VRDP** topped out at an averaged score of 2,215 steps. His explanation: very fine resolution along the first failed trajectory means reinforcement must pass through a long chain of boxes before reaching the critical states.
- **Yendo Hu's quantization** was designed for trials starting at (0,0), so it may be disadvantaged by random starts. In Hu's own AHC system it balanced for more than 10,000 steps after about 13 trials.
- **Learning curves:** Fig 45 (PDF 240 / p.227) shows original VRDP and Hu's quantization, both under 2,500 steps. Fig 46 (PDF 241 / p.228) ranks the four best: diagonal split, generated, uniform grid, enhanced VRDP.
- **Key quote** (PDF 239 / p.226): "visited states are not necessarily important states".

### §6.5 Case study: pole balancing (PDF 239–249 / p.226–236)

**Task** (Fig 47, PDF 242 / p.229).

- A cart on a track (|x| < 2.4 m) with a hinged pole (|θ| < 12°), pushed with ±10 N.
- Parameters: combined mass 1.1 kg, pole mass 0.1 kg, pivot-to-centre distance 0.5 m, Δt = 0.02 s.
- The equations of motion follow Anderson & Miller (1990).
- The reward is −1 on failure, and nothing otherwise.

**§6.5.1 Analysis** (PDF 243–247 / p.230–234).

- Unlike the puck task, the thrust always dominates. The pole's angular acceleration stays in [−17.38, −11.16] for f = +10 (Fig 48, PDF 244 / p.231), and cart acceleration is mainly set by the push (Figs 49–50, PDF 245–246 / p.232–233).
- **The difficulty** is that balancing the pole and centring the cart can conflict, and sometimes require a counter-intuitive "wrong" push first.
- Near equilibrium, a single linear rule suffices (Geva & Sitte 1993).

**§6.5.2 Results** (PDF 248–249 / p.235–236).

- **From scratch:** 26 feature detectors. It balanced the pole for over 100 million steps after 6,000 trials. Most regions had one prototype; some merged regions held up to 13.
- **Head-to-head test:** 10 experiments of 20,000 trials each, scoring the best trial length.
  - Generated representation: 3,054,117 steps.
  - Hand-designed 162-box representation (Barto, Sutton & Anderson 1983): 4,224,068 steps.
- **Scale:** 100,000 steps is about 33 minutes of simulated real time.
- **Literature comparison:**
  - Anderson (1986): about 28,000 steps, with a 70-weight backpropagation network.
  - Barto, Sutton & Anderson (1983): nearly 80,000 steps, AHC with 162 boxes.
  - Hu & Fellman (1996): about 200,000 steps, with 105 boxes.
  - Munos & Moore (1999): a related task, using 40,000–80,000 boxes.
- **His main finding:** a representation generated on-line performed comparably to one hand-designed for the task.

### §6.6 Discussion and §6.7 Future work (PDF 249–250 / p.236–237)

- The experiments support the soundness of the ideas. The generated puck representation beat others' representations. The pole representation was comparable to a hand-designed one, smaller, and built from scratch.
- **Future work:**
  - use the surprising-state test directly as a split trigger
  - build an internal model to replace active investigations
  - study the active learner as an efficient method in its own right
  - extend to policy-based systems and to non-partition representations

---

## 10. Chapter 7: Conclusion (PDF 251–256 / p.238–243)

**Summary of the argument** (PDF 251–252 / p.238–239):

- Chapter 3 formalised cognitive economy and tied adequacy to low incremental regret.
- Chapter 4 defined generalized action values and showed that they depend on the representation.
- Chapter 5 proved that partitions separating incompatible states are ε-adequate.
- Chapter 6 automated construction of effective representations on-line.

**§7.1 Contributions** (PDF 252–253 / p.239–240): see §2 of this digest.

**§7.2 Future work** (PDF 254–256 / p.241–243):

- extend the adequacy and compatibility criteria to non-partition representations, including detectors that differ per action (the most important item, in his view)
- extend Theorem 5.1 to coarse coding, and seek necessary-and-sufficient conditions
- connect feature importance to beneficial generalization over pure sets, and refine importance measures
- study the active learning algorithm in its own right
- try non-active schemes
- tackle more complex tasks, balancing the system's parts: value learning vs representation learning, top-level Q-learning vs active investigation, splitting vs consolidating, and boundary accuracy vs economy
- **Cognitive psychology:** use these ideas to evaluate expert representations and human performance, since human perception and decision-making appear to follow similar principles (Harnad 1987; Berlin & Kay 1969; Simon 1957)

---

## 11. Afterword (PDF 257–259 / p.244–246)

**Epigraphs:** Quine, that we adopt the simplest conceptual scheme into which "the disordered fragments of raw experience" fit; and Kant, that the order in nature "we ourselves introduce".

**A reflective essay.**

- People learn to categorise early: native-language speech sounds, parents' faces. Categorising by our goals makes the world manageable, but it also removes us from reality itself.
- He quotes Robert Pirsig's *Zen and the Art of Motorcycle Maintenance* at length. We take "a handful of sand" from the landscape of awareness and call it the world, then divide it with the "knife" of discrimination.
- We can't survive without categories, but we must be ready to re-categorise when a representation proves inadequate.
- His model says nothing about where rewards come from. Bodily, social, cultural and religious sources of value lie outside it, "possibly beyond formal description".
- He closes by saying that the everyday human skill of categorisation "will probably always be seen as art".

---

## 12. Glossary of key terms (with defining pages)

| Term | Meaning in the dissertation | Where defined |
|---|---|---|
| Reinforcement learning | Learning to act from sparse, delayed numeric reward given by a critic | §1.2, PDF 17 / p.4 |
| Discrete representation | His term for tabular: one detector per state | §1.2.5, about PDF 26 / p.13 |
| Q-learning | One-step TD learning of action values (Watkins 1989) | Eq 5, PDF 57 / p.44 |
| Feature / feature detector f | A function from states to [0,1] measuring how strongly a feature is present | §3.3.3, PDF 106–107 / p.93–94 |
| Recognition set S_f | The states where f(s) > 0 | PDF 108 / p.95 |
| Generalized state | A set of states treated alike by the representation | PDF 108 / p.95 |
| Preferred action set pref(s) | The optimal actions at s; pref_ε(s) is the actions within ε of best | PDF 109 / p.96 |
| Pure / mixed set | States sharing / not sharing a preferred action; also ε-pure | PDF 109 / p.96 |
| Feature importance I(f) | How much a feature separates action values; |w₁ − w₂|/2 for two actions | §3.4, PDF 113–116 / p.100–103 |
| Cognitive economy | Maximum useful information for least effort (Rosch, Rescher); three aspects: feature-set size, relevance, necessary distinctions | §3.2, PDF 93–96 / p.80–83 |
| Policy distinction | Separating states that need different actions | Fig 15, PDF 117 / p.104 |
| Value distinction | Separating a state much better or worse than its group | Fig 17, PDF 119 / p.106 |
| Unnecessary distinction | A split that changes no decision | Fig 16, PDF 118 / p.105 |
| Sound decision | A choice whose loss is within tolerance | PDF 120 / p.107 |
| Incremental regret | Loss from one decision under the representation, versus the best | Fig 19, PDF 121–122 / p.108–109 |
| Q1, V1, pref1_ε | One-step-lookahead values under the representation | Defs 3.1–3.3, PDF 125–126 / p.112–113 |
| ε-adequacy | Representation values within ε of truth, and greedy choices within ε of best | Def 3.4, PDF 127 / p.114 |
| State compatibility | Conditions under which two states may share a region | Def 3.5, PDF 131 / p.118 |
| υ (upsilon), υ0, υ1 | True values under a representation; one-step and whole-path versions | PDF 98–101 / p.85–88; PDF 137 / p.124 |
| Generalized action values | The true values of regions; a property of the representation | Ch 4, Eq 23, PDF 138 / p.125 |
| Soft state aggregation | Singh, Jaakkola & Jordan's (1995) probabilistic region values | PDF 149–150 / p.136–137 |
| Convex Generalization Property (CGP) | Generalized values are weighted averages of covered states' values | Def 4.1, PDF 160 / p.147 |
| State separation | No detector responds to both states: f(s1)·f(s2) = 0 | Def 5.11, PDF 180 / p.167 |
| Common Assumptions | Finite states, CGP, normalized detectors, Q1 = υ0 | Def 5.12, PDF 181 / p.168 |
| Surprising state | A state whose observed outcome would change its region's value by more than ε, or its policy | §6.2.2, PDF 213–215 / p.200–202 |
| Replacing stack | A LIFO stack where pushing removes earlier entries from the same region | §6.2.3, PDF 216 / p.203 |
| Mini-trial / active investigation | Short runs of each action from a state to get its full value profile | PDF 216–218 / p.203–205 |
| Prototype / primary prototype | The centre of a nearest-neighbour region; the lowest-index prototype heads a merged region | §6.2.1 and §6.2.4, PDF 210–212, 219 / p.197–199, 206 |
| Reliable source / reliable prototype | At least one / every action updated ≥ MIN_UPDATES (3) times | PDF 212–213 / p.199–200 |
| Controllable / doomed / critical states | Puck states from which failure is avoidable / unavoidable / where the next action decides | §6.4.1, PDF 229–231 / p.216–218 |

---

## 13. Figures, tables and equations by page

### Figures (PDF / printed)

| # | Subject | Page |
|---|---|---|
| 1 | 5×4 gridworld | 22 / 9 |
| 2 | Gridworld partitioned by preferred actions | 32 / 19 |
| 3 | Agent and environment | 49 / 36 |
| 4 | Three-node task | 58 / 45 |
| 5 | Larger gridworld with generalization | 68 / 55 |
| 6 | Two-action gridworld | 76 / 63 |
| 7 | Q(right) − Q(up) surface | 79 / 66 |
| 8 | State-probability distribution | 81 / 68 |
| 9 | Hidden-state region | 85 / 72 |
| 10 | Successful feature extractions | 87 / 74 |
| 11 | Representation simplifies the environment | 92 / 79 |
| 12 | Recognition function for "tall" | 107 / 94 |
| 13 | Several gridworld representations | 110 / 97 |
| 14 | Widely separated action values | 114 / 101 |
| 15 | Policy distinction | 117 / 104 |
| 16 | Unnecessary distinction | 118 / 105 |
| 17 | Value distinction | 119 / 106 |
| 18 | Policy and value distinctions together | 120 / 107 |
| 19 | Incremental regret | 121 / 108 |
| 20 | State compatibility | 130 / 117 |
| 21 | Three representations of the 4×4 grid | 136 / 123 |
| 22 | Optimal path, partitioned grid | 142 / 129 |
| 23 | Soft state aggregation: Q(right) | 158 / 145 |
| 24 | Soft state aggregation: Q difference | 159 / 146 |
| 25 | Regional errors: Q(right) | 161 / 148 |
| 26 | Regional errors: Q difference | 162 / 149 |
| 27 | Counterexample detectors | 165 / 152 |
| 28 | Global errors: Q difference | 166 / 153 |
| 29 | Discrete Q(right) | 168 / 155 |
| 30 | Discrete Q difference | 169 / 156 |
| 31 | Possibly necessary value distinction | 196 / 183 |
| 32 | Algorithm top level | 212 / 199 |
| 33 | Selecting surprising states | 215 / 202 |
| 34 | Active investigations | 218 / 205 |
| 35 | Feature extraction algorithm | 221 / 208 |
| 36 | Compatibility test | 222 / 209 |
| 37 | Puck on a hill | 228 / 215 |
| 38 | Controllable states | 230 / 217 |
| 39 | Ideal representation | 231 / 218 |
| 40 | Generated, 24 categories | 233 / 220 |
| 41 | From good seed | 234 / 221 |
| 42 | VRDP-inspired | 236 / 223 |
| 43 | Enhanced VRDP | 237 / 224 |
| 44 | Yendo Hu controllability quantization | 238 / 225 |
| 45 | VRDP vs Hu curves | 240 / 227 |
| 46 | Four best curves | 241 / 228 |
| 47 | Cart-pole | 242 / 229 |
| 48 | Pole angular acceleration | 244 / 231 |
| 49 | Cart acceleration, f = −10 | 245 / 232 |
| 50 | Cart acceleration, f = +10 | 246 / 233 |

### Tables (PDF / printed)

| # | Subject | Page |
|---|---|---|
| 1 | Max returns | 25 / 12 |
| 2 | Q(s,a) table | 27 / 14 |
| 3–4 | Discrete values for up and right | 137 / 124 |
| 5–6 | Whole-path partition values | 144 / 131 |
| 7–8 | One-step partition values | 147 / 134 |
| 9 | Random-policy state probabilities | 157 / 144 |
| 10 | Soft state aggregation | 158 / 145 |
| 11–12 | Whole-path true values | 160 / 147 |
| 13 | Regional error minimization | 160 / 147 |
| 14 | Global error minimization | 165 / 152 |
| 15 | Ranking inconsistency | 176 / 163 |
| 16 | δ > ε/2 | 177 / 164 |
| 17 | Value incompatibilities | 177 / 164 |
| 18 | Eq 43 not met | 178 / 165 |

### Equations (PDF / printed, where first stated)

| Eqs | Subject | Page |
|---|---|---|
| 1–2 | Bellman (Vπ, Qπ) | 55 / 42 |
| 3–4 | Bellman optimality | 56 / 43 |
| 5 | Q-learning update | 57 / 44 |
| 6–8 | Three-node values | 58–59 / 45–46 |
| 9–12 | Gradient descent | 72 / 59 |
| 13–15 | Linear model and update | 98 / 85 |
| 16–17 | Whole-path and one-step targets | 99 / 86 |
| 18 | Reduction to Q-learning | 101 / 88 |
| 19–22 | State compatibility | 131 / 118 |
| 23 | Region-action value | 138 / 125 |
| 24–26 | Region-action value, continued | 139 / 126 |
| 27–28 | Generalized Bellman optimality | 141 / 128 |
| 29 | Worked-example value | 145 / 132 |
| 30–33 | Soft state aggregation | 149–150 / 136–137 |
| 34–37 | Error criteria | 152–153 / 139–140 |
| 38–40 | Weighted-average solution | 154 / 141 |
| 41 | Global least squares | 155 / 142 |
| 42 | CGP | 163 / 150 |
| 43–46 | Compatibility conditions in Ch 5 | 174 / 161 |
| 47–56 | Inside the Ch 5 proof | 181–190 / 168–177 |

The Chapter 6 puck and pole equations of motion (PDF 227–229, 243 / p.214–216, 230) are unnumbered.

---

## 14. Key cited works

The bibliography has 61 numbered entries (PDF 260–265 / p.247–252). The ones the argument leans on most:

**Reinforcement learning foundations**

- Sutton & Barto, *Reinforcement Learning* (1998) [53]
- Watkins, PhD thesis (1989) [57]
- Watkins & Dayan, "Q-learning" (1992) [58]
- Sutton, TD learning (1988) [52] and PhD thesis (1984) [51]
- Barto, Sutton & Anderson (1983) [5]: the AHC and the 162-box pole representation
- Kaelbling, Littman & Moore, survey (1996) [27]
- Samuel (1959) [47]; Holland (1986) [23]; Thorndike (1911) [55]
- Tesauro, TD-Gammon (1995) [54]; Crites & Barto (1996) [13]; Zhang & Dietterich (1996) [61]

**Representation and state generalization in RL**

- Chapman & Kaelbling, G-algorithm (1991) [10]
- McCallum, PhD thesis (1995) [33]: U-Tree, utile distinctions
- Moore, VRDP (1991) [37]
- Moore & Atkeson, Prioritized Sweeping (1993) [38] and parti-game (1995) [39]
- Munos & Moore (1999) [43]
- Singh, Jaakkola & Jordan, soft state aggregation (1995) [49]
- Michie & Chambers, BOXES (1968) [34]
- Albus (1981) [2]; Hinton, distributed representations (1984) [20]
- Kohonen (1990) [29]; Moody & Darken (1989) [36]; Poggio & Girosi (1990) [42]
- Carpenter & Grossberg, ART (1988) [9]
- Finton & Hu (1994) [16] and (1995) [17]: his own earlier importance-based feature extraction

**Benchmarks**

- Yendo Hu, PhD thesis (1996) [24], the source of the puck task; Hu & Fellman (1996) [25]
- Anderson, PhD thesis (1986) [3]; Anderson & Miller (1990) [4]
- Geva & Sitte (1993) [18]
- Likas (2001) [30]

**Cognitive science and philosophy**

- Rosch, "Principles of categorization" (1978) [45]
- Rescher, *Cognitive Economy* (1989) [44]
- Simon, *Models of Man* (1957) [48]
- Harnad, *Categorical Perception* (1987) [19], with Bornstein [8] and Snowdon [50] in that volume
- Berlin & Kay, *Basic Color Terms* (1969) [6]
- Werker & Tees (1984) [60]
- Collins & Quillian (1969) [11]; Conrad (1972) [12]
- de Groot, *Thought and Choice in Chess* (1965) [14]
- Duda & Hart (1973) [15]
- Pirsig, *Zen and the Art of Motorcycle Maintenance* (1974) [41]

**Epigraph sources:** Douglas Adams [1], Weizenbaum [59]. The bibliography also lists Hofstadter, *Gödel, Escher, Bach* [21] and Norman, *Things That Make Us Smart* [40]. Where these two are cited in the text was not pinned down.

---

## 15. Notes for answering questions

- **Chapter starts (PDF / printed):**

  | Chapter | Start |
  |---|---|
  | Ch1 | 14 / 1 |
  | Ch2 | 46 / 33 |
  | Ch3 | 89 / 76 |
  | Ch4 | 134 / 121 |
  | Ch5 | 171 / 158 |
  | Ch6 | 204 / 191 |
  | Ch7 | 251 / 238 |
  | Afterword | 257 / 244 |
  | Bibliography | 260 / 247 |

- The one theorem is **Theorem 5.1** (PDF 188 / p.175). It gives sufficient, not necessary, conditions, and only for partition-like (separated) representations.
- The algorithm parameters named in the text are MIN_UPDATES (= 3), ENOUGH_SAMPLES, FE_INTERVAL and CONSOLIDATE_TRIGGER. Only MIN_UPDATES has a value given in the text that was read for this digest.
- The headline numbers:
  - **Puck:** 24 generated categories, reaching the 5,000,000-step test cap. Original VRDP scored 2,215 steps.
  - **Pole:** 26 generated detectors. Test score 3,054,117 vs 4,224,068 for the hand-designed 162 boxes. Over 100 million steps during generation.
