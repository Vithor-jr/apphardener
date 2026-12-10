import './styles.css'

export default function Logotipo({ compacto = false }: { compacto?: boolean }) {
	const Nome = compacto ? 'div' : 'h1'

	return (
		<div className={compacto ? 'logotipo compacto' : 'logotipo'}>
			<svg className='icone' viewBox='0 0 160 160' aria-hidden='true'>
				{/* escudo */}
				<path
					d='M70 6C85 16 105 22 130 24C132 88 112 128 70 154C28 128 8 88 10 24C35 22 55 16 70 6Z'
					fill='none' stroke='#2563eb' strokeWidth='12'
				/>
				{/* </> */}
				<path
					d='M52 56L34 74L52 92M88 56L106 74L88 92M77 48L63 100'
					fill='none' stroke='#f1f5f9' strokeWidth='8'
				/>
				{/* cadeado */}
				<circle cx='122' cy='126' r='30' fill='#0a3b3a' />
				<path d='M111 122v-7a11 11 0 0 1 22 0v7' fill='none' stroke='#10b981' strokeWidth='6' />
				<rect x='104' y='121' width='36' height='27' rx='5' fill='#10b981' />
				<circle cx='122' cy='132' r='4' fill='#0a3b3a' />
				<rect x='120' y='132' width='4' height='9' fill='#0a3b3a' />
			</svg>

			<div>
				<Nome className='logo'>App<span>Hardener</span></Nome>
				{!compacto && (
					<>
						<p className='slogan'>Diagnostique • Priorize • Fortaleça</p>
						<span className='descricao'>Aplicações web mais seguras, passo a passo.</span>
					</>
				)}
			</div>
		</div>
	)
}