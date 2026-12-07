# Black Book: https://docs.google.com/document/d/1f1VTjpY6gCaAhBC-0RmTNlGeUzdK8zs2EOPj4v8MeG4/edit?usp=sharing
# Abstract
- CodeVit is a code editor and compiler supporting JavaScript, C++, Python and Java.
- Used NextJS with TypeScript for building this project.
- Used AceEditor to build the code editor, reference: https://github.com/ajaxorg/ace
- Used Glot API to run the code, reference: https://github.com/glotcode/docker-run
- Used Zustand for global state management, reference: https://github.com/pmndrs/zustand


# Tech Stack
  - NextJS
  - TypeScript
  - TailwindCSS
  - Zustand


# Testing
  - Vitest unit tests for the pure logic: 174 tests in 21 files, no database or network needed.
  - Run them all with `pnpm test`, or one file with `npx vitest run src/lib/__tests__/<name>.test.ts`.
  - See [TESTS.md](./TESTS.md) for every test ID, what it asserts, the last recorded result and how to follow along.


# Requirements Specification
  ## Functional Requirements
  - Auto-completion suggestion for coding efficiency.
  - Syntax highlighting for better readability.
  - Support for multiple programming languages.
  - Responsive design to accommodate various devices.

  ## Non-Functional Requirements
  - High availability and performance.
  - User-friendly interface with customizable themes.



# High-level designs
## Conceptual Model
<img width="1226" height="569" alt="HLD of CodeVit" src="https://github.com/user-attachments/assets/ee7175b6-1b64-4112-8cd0-9e4b07789e34" />

## Deployment Diagram
<img width="868" height="1004" alt="Deployment_Diagram" src="https://github.com/user-attachments/assets/44806bac-256a-4008-8cfd-506d2c7e5a93" />



# Low-level designs
## ER Diagram
<img width="1445" height="846" alt="ER" src="https://github.com/user-attachments/assets/8ecfee6f-50be-484b-8fb3-904fe70ddda0" />

## Data Flow Diagram
<img width="1600" height="368" alt="DFD_L0" src="https://github.com/user-attachments/assets/6ca16824-5c89-4d19-9f92-99792fc31dae" />

<img width="1411" height="405" alt="DFD_L1" src="https://github.com/user-attachments/assets/30c51805-2ab2-4603-aa90-d18e85c5ba57" />

<img width="1530" height="666" alt="DFD_L2" src="https://github.com/user-attachments/assets/4aa715af-9834-45b5-8226-c318384f96fc" />

## Use Case Diagram
<img width="663" height="593" alt="Use_Case_Diagram" src="https://github.com/user-attachments/assets/c87032ec-3fe8-41cd-8840-9f8e1337b62e" />

## Class Diagram
<img width="1600" height="1391" alt="Class_Diagram" src="https://github.com/user-attachments/assets/7d49eab6-ed9e-4f0e-9878-29b118c2e685" />

## Activity Diagram
<img width="857" height="1600" alt="Activity_Diagram" src="https://github.com/user-attachments/assets/f2b5fe29-f33b-46f5-89af-851d9f68bf0f" />

## Sequence Diagram
<img width="976" height="857" alt="Sequence_Diagram" src="https://github.com/user-attachments/assets/71fcc58c-7583-40f2-b395-dd4dc37495eb" />
