import Image from 'next/image';

const scenes = {
  supervisor: 'Site supervisor checking a smartphone during an office fit-out',
  workstations: 'Technicians assembling a modular workstation',
  tablet: 'Two supervisors reviewing site plans on a tablet',
  'cabin-install': 'Installers fitting cabinetry in an executive office',
  crew: 'An installation team fitting out a corporate office',
  attendance: 'Supervisor checking attendance as the team arrives',
  partitions: 'Installers aligning a modular office partition',
  completed: 'A completed office with rows of modern workstations',
  inspection: 'Site engineer checking the fit of a desk',
  phone: 'Team member using a smartphone on the office floor',
  plans: 'Installation team studying a floor plan',
  cabin: 'Executive cabin with a bespoke desk and built-in shelving',
  conference: 'Technicians assembling a conference table',
  coordinator: 'Site supervisor directing the installation team',
  panorama: 'A panoramic view across a finished office at dusk',
};

export type Scene = keyof typeof scenes;

export default function WorkplacePhoto({ scene, priority, active = true }: {
  scene: Scene; priority?: boolean; active?: boolean;
}) {
  return <Image src={'/workplace/' + scene + '.webp'} alt={scenes[scene]} fill unoptimized
    className={active ? 'ops-photo is-active' : 'ops-photo'} aria-hidden={!active} priority={priority} />;
}
