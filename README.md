<div align="center" style="line-height:1.2; margin:0; padding:0;">
<h1 style="margin-bottom:0em;">Jojo4D: Bundle Adjustment<br>Strikes Back in Dynamic Scenes</h1>

<a href="https://ethz-vlg.github.io/jojo4d/assets/jojo4d-paper.pdf"><img src="https://img.shields.io/badge/Paper-PDF-0072b2?logo=adobeacrobatreader&logoColor=white" alt="Paper"></a>
<a href="https://ethz-vlg.github.io/jojo4d/"><img src="https://img.shields.io/badge/Project%20Page-009e73?logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJ3aGl0ZSIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTIiIHI9IjEwIi8%2BPHBhdGggZD0iTTEyIDJhMTQuNSAxNC41IDAgMCAwIDAgMjAgMTQuNSAxNC41IDAgMCAwIDAtMjAiLz48cGF0aCBkPSJNMiAxMmgyMCIvPjwvc3ZnPg%3D%3D" alt="Project Page"></a>
<a href="https://youtu.be/Ysh19mboTIU"><img src="https://img.shields.io/badge/Video-ff0000?logo=youtube&logoColor=white" alt="Video"></a>
<a href="https://ethz-vlg.github.io/jojo4d/#comparison"><img src="https://img.shields.io/badge/Interactive%203D%20Results-cc79a7?logo=threedotjs&logoColor=white" alt="Interactive 3D Results"></a>
<a href="https://huggingface.co/ethz-vlg/jojo4d"><img src="https://img.shields.io/badge/Assets-e69f00?logo=huggingface&logoColor=white" alt="Assets"></a>
<br>
[**Johannes Weidenfeller**](https://vlg.inf.ethz.ch/team/Johannes-Weidenfeller.html)<sup>1</sup> · 
[**Frano Rajič**](https://m43.github.io/)<sup>1</sup> · 
[**Dante Boeri**](https://github.com/DronteBronte)<sup>1</sup> · 
[**Sergey Prokudin**](https://sergeyprokudin.github.io)<sup>1</sup> · 
[**Siyu Tang**](https://vlg.inf.ethz.ch/team/Prof-Dr-Siyu-Tang.html)<sup>1</sup>
<br>
<sup>1</sup>[ETH Zürich](https://vlg.inf.ethz.ch/)
</div>

<p align="center">
  <img alt="Jojo4D reconstructs dynamic scenes and their cameras from synchronized videos" src="assets/teaser.gif" width="100%">
</p>

Jojo4D reconstructs dynamic scenes from as few as two synchronized, uncalibrated cameras, whether they are stationary, moving or mixed. It starts from feed-forward estimates and refines camera intrinsics, poses and sparse geometry with a robust bundle adjustment on tracks built from dense matches. Synchronized views constrain static and moving surfaces alike, and stationary points connect observations across time. With the cameras fixed, Jojo4D triangulates reliable anchors and aligns the feed-forward point maps to them to complete each frame's point cloud.

## Code

The code will be released in this repository.

## Citation

```bibtex
@misc{weidenfeller2026jojo4d,
  title  = {{Jojo4D}: Bundle Adjustment Strikes Back in Dynamic Scenes},
  author = {Weidenfeller, Johannes and Raji{\v{c}}, Frano and Boeri, Dante
            and Prokudin, Sergey and Tang, Siyu},
  year   = {2026}
}
```
